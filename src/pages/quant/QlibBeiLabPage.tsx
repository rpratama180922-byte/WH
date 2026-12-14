import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  History,
  Layers,
  Play,
  RefreshCw,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
} from 'recharts';
import { useModuleInsightOverride, type StrategicInsightPayload } from '../../context/ModuleInsightContext.tsx';
import { formatIDR } from '../../lib/finance.ts';
import {
  MAX_SELECTED_ISSUERS,
  readSelectedIssuerSymbols,
  saveSelectedIssuerSymbols,
} from '../../lib/selectedIssuers.ts';

interface QlibStatusResponse {
  ok: boolean;
  wealthrioUniverseCount?: number;
  issuers?: Array<{ symbol: string; name: string }>;
  environment?: {
    pythonVersion: string;
    pythonExecutable?: string;
    pythonSupported?: boolean;
    qlibAvailable: boolean;
    qlibVersion: string | null;
    cythonExtensionsOk: boolean;
    lightgbmVersion: string | null;
    dumpBinScript: string | null;
    dumpBinScriptError?: string | null;
    dependencyInstallCommand?: string;
    supportedRuntimeSetupCommand?: string;
    error: string | null;
  };
  store?: {
    ready: boolean;
    qlibDir: string;
    calendarDays: number;
    startDate: string | null;
    endDate: string | null;
    instrumentsCount: number;
    featureDirsCount: number;
    binFilesCount: number;
    universes: Record<string, number>;
    lastDumpedAt: string | null;
    dumpDurationMs: number | null;
  };
  runs?: QlibRunSummary[];
  error?: string;
}

interface QlibRunSummary {
  runId: string;
  createdAt: string;
  featureSet: string;
  universe: string;
  universeCount: number;
  topk: number;
  nDrop: number;
  annualizedReturnPct: number;
  excessReturnPct: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
  testIc: number;
  testRankIc: number;
  durationMs: number;
}

interface QlibFactorItem {
  rank: number;
  name: string;
  gainImportance: number;
  gainSharePct: number;
  splitCount: number;
  ic: number;
  rankIc: number;
  icir: number;
  direction: string;
  description: string;
}

interface QlibTopPickItem {
  rank: number;
  symbol: string;
  name: string;
  sector: string;
  isSyariah: boolean;
  predScore: number;
  latestClose: number | null;
  momentum5dPct: number | null;
  momentum20dPct: number | null;
  avgVolume20d: number | null;
  signal: string;
}

interface QlibWorkflowResult {
  ok: boolean;
  runId: string;
  createdAt: string;
  durationMs: number;
  config: {
    featureSet: 'Alpha158' | 'Alpha360';
    universe: string;
    selectedSymbols?: string[];
    topk: number;
    nDrop: number;
    learningRate: number;
    numLeaves: number;
    maxDepth: number;
    numBoostRound: number;
    buyCost: number;
    sellCost: number;
  };
  dataSummary: {
    universeInstruments: number;
    totalBinaryInstruments: number;
    featureCount: number;
    trainSegment: [string, string];
    validSegment: [string, string];
    testSegment: [string, string];
    latestSignalDate: string;
    bestIteration: number;
  };
  predictionQuality: {
    testIc: number;
    testRankIc: number;
    testIcir: number;
    testRankIcir: number;
    icPositiveDaysPct: number;
  };
  metrics: {
    tradingDays: number;
    cumulativeReturnPct: number;
    benchmarkCumulativeReturnPct: number;
    annualizedReturnPct: number;
    benchmarkAnnualizedReturnPct: number;
    excessReturnPct: number;
    annualizedVolatilityPct: number;
    sharpeRatio: number;
    informationRatio: number;
    maxDrawdownPct: number;
    calmarRatio: number;
    winRatePct: number;
    beatBenchmarkPct: number;
    avgDailyTurnoverPct: number;
  };
  equityCurve: Array<{
    date: string;
    strategyEquity: number;
    benchmarkEquity: number;
    excessEquity: number;
    drawdownPct: number;
    strategyReturnPct: number;
    benchmarkReturnPct: number;
    turnoverPct: number;
    holdingsCount: number;
  }>;
  monthlyReturns: Array<{
    month: string;
    strategyReturnPct: number;
    benchmarkReturnPct: number;
    excessReturnPct: number;
    tradingDays: number;
  }>;
  icSeries: Array<{
    date: string;
    ic: number;
    rankIc: number;
  }>;
  topFactors: QlibFactorItem[];
  topPicks: QlibTopPickItem[];
  strategicInsight: string;
  error?: string;
}

const UNIVERSE_OPTIONS = [
  { value: 'custom', label: 'Pilihan Emiten (ceklist manual - max 50)' },
] as const;

function formatUniverseLabel(code: string): string {
  const found = UNIVERSE_OPTIONS.find((u) => u.value === code);
  return found ? found.label : code.toUpperCase();
}

export const QlibBeiLabPage: React.FC = () => {
  const [status, setStatus] = useState<QlibStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [dumping, setDumping] = useState(false);
  const [fetchingSelectedData, setFetchingSelectedData] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Workflow parameters
  const [featureSet, setFeatureSet] = useState<'Alpha158' | 'Alpha360'>('Alpha158');
  const [selectedIssuers, setSelectedIssuers] = useState<string[]>(readSelectedIssuerSymbols);
  const [issuerFilter, setIssuerFilter] = useState('');
  const [issuerInput, setIssuerInput] = useState('');
  const [topk, setTopk] = useState<number>(20);
  const [nDrop, setNDrop] = useState<number>(4);
  const [learningRate, setLearningRate] = useState<number>(0.05);
  const [numLeaves, setNumLeaves] = useState<number>(63);
  const [maxDepth, setMaxDepth] = useState<number>(6);
  const [numBoostRound, setNumBoostRound] = useState<number>(120);

  const [activeRun, setActiveRun] = useState<QlibWorkflowResult | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'factors' | 'signals' | 'pipeline'>('overview');

  const filteredIssuers = useMemo(() => {
    const query = issuerFilter.trim().toLocaleLowerCase();
    return (status?.issuers ?? []).filter(
      (issuer) => !query || issuer.symbol.toLocaleLowerCase().includes(query) || issuer.name.toLocaleLowerCase().includes(query)
    );
  }, [issuerFilter, status?.issuers]);

  const toggleIssuer = (symbol: string) => {
    setSelectedIssuers((selected) => {
      if (selected.includes(symbol)) {
        return selected.filter((item) => item !== symbol);
      }
      // Enforce max 50 symbols
      if (selected.length >= MAX_SELECTED_ISSUERS && !selected.includes(symbol)) {
        return selected; // Already at max, don't add more
      }
      return [...selected, symbol];
    });
  };

  const addManualIssuers = () => {
    const requested = issuerInput
      .split(/[\s,;]+/)
      .map((symbol) => symbol.trim().toUpperCase().replace(/\.JK$/i, ''))
      .filter(Boolean);
    if (requested.length === 0) return;

    const availableSymbols = new Set((status?.issuers ?? []).map((issuer) => issuer.symbol.toUpperCase()));
    const unknown = [...new Set(requested.filter((symbol) => !availableSymbols.has(symbol)))];
    if (unknown.length > 0) {
      setErrorMsg(`Kode emiten tidak ditemukan: ${unknown.join(', ')}.`);
      return;
    }

    const merged = [...new Set([...selectedIssuers, ...requested])];
    if (merged.length > MAX_SELECTED_ISSUERS) {
      setErrorMsg(`Maksimal ${MAX_SELECTED_ISSUERS} emiten dapat dipilih.`);
      return;
    }

    setErrorMsg(null);
    setSelectedIssuers(merged);
    setIssuerInput('');
  };

  const fetchStatus = useCallback(async (autoLoadLatest = false) => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/qlib/status');
      const data: QlibStatusResponse = await res.json();
      setStatus(data);
      if (autoLoadLatest && data.runs && data.runs.length > 0) {
        const latestId = data.runs[0].runId;
        const rRes = await fetch(`/api/qlib/runs/${encodeURIComponent(latestId)}`);
        if (rRes.ok) {
          const rData: QlibWorkflowResult = await rRes.json();
          if (rData.ok) setActiveRun(rData);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat status Microsoft Qlib.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus(true);
  }, [fetchStatus]);

  useEffect(() => {
    try {
      saveSelectedIssuerSymbols(selectedIssuers);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pilihan emiten.');
    }
  }, [selectedIssuers]);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/market/auto-refresh/config', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbols: selectedIssuers }),
          signal: controller.signal,
        });
        if (!res.ok) {
          const data = (await res.json()) as { message?: string };
          throw new Error(data.message || 'Gagal menyinkronkan pilihan emiten dengan jadwal pembaruan.');
        }
        window.dispatchEvent(new Event('selected-issuers-changed'));
      } catch (err) {
        if (controller.signal.aborted) return;
        setErrorMsg(err instanceof Error ? err.message : 'Gagal menyinkronkan pilihan emiten.');
      }
    }, 250);
    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [selectedIssuers]);

  useEffect(() => {
    if (!status?.issuers) return;
    const availableSymbols = new Set(status.issuers.map((issuer) => issuer.symbol.toUpperCase()));
    setSelectedIssuers((selected) => selected.filter((symbol) => availableSymbols.has(symbol)));
  }, [status?.issuers]);

  const dynamicInsight = useMemo<StrategicInsightPayload | null>(() => {
    if (!activeRun) return null;
    const m = activeRun.metrics;
    const pq = activeRun.predictionQuality;
    const topF = activeRun.topFactors[0];
    const tone: StrategicInsightPayload['tone'] =
      m.excessReturnPct > 2 && pq.testRankIc > 0.01
        ? 'positive'
        : m.excessReturnPct < -3 || m.maxDrawdownPct < -25
          ? 'warning'
          : 'info';

    return {
      verdictBadge: `Qlib ${activeRun.config.featureSet} • Sharpe ${m.sharpeRatio.toFixed(2)}`,
      tone,
      headline: `Qlib ${activeRun.config.featureSet} + LightGBM (${formatUniverseLabel(activeRun.config.universe)})`,
      summary: activeRun.strategicInsight,
      actionPoints: [
        `Return Tahunan: ${m.annualizedReturnPct >= 0 ? '+' : ''}${m.annualizedReturnPct.toFixed(2)}% (Excess ${m.excessReturnPct >= 0 ? '+' : ''}${m.excessReturnPct.toFixed(2)}% vs Benchmark, Max DD ${m.maxDrawdownPct.toFixed(2)}%).`,
        `Kualitas Prediksi Out-of-Sample: Test IC ${pq.testIc.toFixed(4)} · Rank IC ${pq.testRankIc.toFixed(4)} · ICIR ${pq.testIcir.toFixed(3)}.`,
        topF
          ? `Faktor dominan: ${topF.name} (Gain ${topF.gainSharePct}%) — pantau kandidat teratas: ${activeRun.topPicks
              .slice(0, 5)
              .map((p) => p.symbol)
              .join(', ')}.`
          : 'Evaluasi sinyal Top-K pada tab Sinyal Emiten BEI.',
      ],
    };
  }, [activeRun]);

  useModuleInsightOverride(dynamicInsight, activeRun?.runId ?? 'none');

  const handleDumpBin = async () => {
    setDumping(true);
    setErrorMsg(null);
    setToastMsg(null);
    try {
      const res = await fetch('/api/qlib/dump-bin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedSymbols: selectedIssuers }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Konversi dump_bin.py gagal.');
      }
      setToastMsg(
        `Berhasil mengonversi ${data.store?.instrumentsCount ?? data.exportedCsvFiles} emiten BEI (${data.store?.binFilesCount?.toLocaleString('id-ID') ?? 0} file .bin) dalam ${((data.durationMs ?? 0) / 1000).toFixed(1)} detik.`
      );
      await fetchStatus(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjalankan dump_bin.py.');
    } finally {
      setDumping(false);
    }
  };

  const handleFetchSelectedData = async () => {
    setFetchingSelectedData(true);
    setErrorMsg(null);
    setToastMsg(null);
    try {
      const res = await fetch('/api/market/auto-refresh/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols: selectedIssuers, range: '1y' }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        run?: {
          status?: string;
          updatedSymbols?: number;
          sources?: string[];
          message?: string;
        };
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.run || data.run.status === 'FAILED') {
        throw new Error(data.error || data.message || data.run?.message || 'Gagal mengambil data emiten pilihan.');
      }
      const count = data.run.updatedSymbols ?? 0;
      const sources = data.run.sources?.join(', ') || 'sumber tersedia';
      setToastMsg(`Data 1 tahun diperbarui untuk ${count}/${selectedIssuers.length} emiten. Sumber: ${sources}.`);
      await fetchStatus(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengambil data multi-sumber emiten pilihan.');
    } finally {
      setFetchingSelectedData(false);
    }
  };

  const handleRunWorkflow = async () => {
    setRunning(true);
    setErrorMsg(null);
    setToastMsg(null);
    try {
      const res = await fetch('/api/qlib/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          featureSet,
          universe: 'custom',
          selectedSymbols: selectedIssuers,
          topk,
          nDrop,
          learningRate,
          numLeaves,
          maxDepth,
          numBoostRound,
          buyCost: 0.0015,
          sellCost: 0.0025,
        }),
      });
      const data: QlibWorkflowResult = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal menjalankan Qlib workflow.');
      }
      setActiveRun(data);
      setActiveTab('overview');
      setToastMsg(
        `Selesai! ${data.config.featureSet} (${data.dataSummary.featureCount} faktor) + LightGBM pada ${data.dataSummary.universeInstruments} emiten BEI selesai dalam ${(data.durationMs / 1000).toFixed(1)} detik.`
      );
      await fetchStatus(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjalankan Qlib Factor Mining & Backtest.');
    } finally {
      setRunning(false);
    }
  };

  const handleLoadRun = async (runId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/qlib/runs/${encodeURIComponent(runId)}`);
      const data: QlibWorkflowResult = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Gagal memuat eksperimen.');
      setActiveRun(data);
      setActiveTab('overview');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat riwayat eksperimen.');
    }
  };

  const topFactorChartData = useMemo(() => {
    if (!activeRun) return [];
    return activeRun.topFactors.slice(0, 15).map((f) => ({
      name: f.name,
      gainSharePct: f.gainSharePct,
      ic: f.ic,
    }));
  }, [activeRun]);

  const storeReady = Boolean(status?.store?.ready);
  const envOk = Boolean(status?.environment?.qlibAvailable);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <Cpu className="w-3.5 h-3.5" />
                Microsoft Qlib AI Engine
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                Alpha158 &amp; Alpha360
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/25">
                LightGBM Top-K Backtest
              </span>
            </div>
            <h1 className="font-heading text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Qlib AI Quant Lab — Seleksi Manual (maksimal {MAX_SELECTED_ISSUERS} emiten)
            </h1>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] max-w-3xl">
              Pipeline Qlib hanya mengonversi dan memproses {selectedIssuers.length} emiten yang dipilih, lalu menjalankan
              kecepatan tinggi (<code className="font-mono">dump_bin.py</code>), ekstraksi faktor otomatis{' '}
              <strong>Alpha158 / Alpha360</strong>, pelatihan model <strong>LightGBM</strong>, dan backtesting portofolio
              Top-K Dropout dengan biaya transaksi BEI (beli 0,15%, jual 0,25%).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFetchSelectedData}
              disabled={fetchingSelectedData || dumping || running || selectedIssuers.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E2536] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#EEF2F6] dark:hover:bg-[#273147] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-500 ${fetchingSelectedData ? 'animate-spin' : ''}`} />
              {fetchingSelectedData ? 'Mengambil data pilihan...' : 'Ambil data 1 tahun (multi-sumber)'}
            </button>
            <button
              type="button"
              onClick={handleDumpBin}
              disabled={dumping || running || fetchingSelectedData || !envOk || selectedIssuers.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E2536] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#EEF2F6] dark:hover:bg-[#273147] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {dumping ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5 text-sky-500" />}
              {dumping ? `Mengonversi ${selectedIssuers.length} emiten...` : storeReady ? 'Perbarui Qlib Binary (pilihan)' : `Konversi ${selectedIssuers.length} emiten ke Qlib Binary`}
            </button>

            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={running || dumping || fetchingSelectedData || !storeReady || selectedIssuers.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
            >
              {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {running ? `Menjalankan ${featureSet} + LightGBM...` : 'Jalankan Factor Mining & Backtest'}
            </button>
          </div>
        </div>

        {/* Status Telemetry Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-lg border border-[#E2E7F0] dark:border-[#232A3B] bg-[#F8FAFC] dark:bg-[#0F131D] p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#8C95AA]">Runtime Qlib &amp; Cython</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {loadingStatus ? (
                <span>Memeriksa...</span>
              ) : envOk ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    pyqlib {status?.environment?.qlibVersion} • LGBM {status?.environment?.lightgbmVersion}
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Belum Tersedia</span>
                </>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E7F0] dark:border-[#232A3B] bg-[#F8FAFC] dark:bg-[#0F131D] p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#8C95AA]">Database Biner BEI</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <Database className={`w-3.5 h-3.5 shrink-0 ${storeReady ? 'text-emerald-500' : 'text-amber-500'}`} />
              <span>
                {storeReady
                  ? `${status?.store?.instrumentsCount ?? 0} Emiten (${(status?.store?.binFilesCount ?? 0).toLocaleString('id-ID')} file .bin)`
                  : 'Belum dikonversi (klik dump_bin.py)'}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E7F0] dark:border-[#232A3B] bg-[#F8FAFC] dark:bg-[#0F131D] p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#8C95AA]">Kalender Bursa BEI</div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {storeReady
                ? `${status?.store?.calendarDays ?? 0} Hari (${status?.store?.startDate ?? '-'} s/d ${status?.store?.endDate ?? '-'})`
                : 'Menunggu dump_bin.py'}
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E7F0] dark:border-[#232A3B] bg-[#F8FAFC] dark:bg-[#0F131D] p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#8C95AA]">Riwayat Eksperimen</div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {status?.runs?.length ?? 0} Eksperimen Tersimpan
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {toastMsg && (
          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
        {status?.environment && (!envOk || !status.environment.dumpBinScript) && (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 space-y-1">
            {!envOk && (
              <>
                <p>
                  {status.environment.pythonSupported === false
                    ? `Python ${status.environment.pythonVersion} tidak tercantum pada classifier pyqlib di PyPI; gunakan Python 3.8–3.12 dan arahkan PYTHON_BIN ke interpreter tersebut.`
                    : 'Runtime pyqlib dan LightGBM belum tersedia pada interpreter Python yang dipakai aplikasi.'}
                </p>
                {status.environment.error && <p>Diagnostik: {status.environment.error}</p>}
                {status.environment.pythonSupported === false ? (
                  status.environment.supportedRuntimeSetupCommand && (
                    <p>Siapkan interpreter yang didukung: <code>{status.environment.supportedRuntimeSetupCommand}</code></p>
                  )
                ) : status.environment.dependencyInstallCommand ? (
                  <p>Pasang dependensi pada interpreter yang sama: <code>{status.environment.dependencyInstallCommand}</code></p>
                ) : null}
              </>
            )}
            {!status.environment.dumpBinScript && (
              <p>
                {status.environment.dumpBinScriptError ??
                  'Sediakan dump_bin.py lewat QLIB_REPO_DIR atau QLIB_DUMP_BIN_SCRIPT.'}
              </p>
            )}
            <a
              href="https://qlib.readthedocs.io/en/latest/start/installation.html"
              target="_blank"
              rel="noreferrer"
              className="inline-block underline underline-offset-2"
            >
              Panduan instalasi resmi Qlib
            </a>
          </div>
        )}
      </div>

      {/* Configuration Panel */}
      <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            Konfigurasi Factor Mining &amp; Model LightGBM
          </h2>
          <span className="text-[11px] text-[#64748B] dark:text-[#8C95AA]">
            Biaya Transaksi BEI: Beli 0,15% • Jual 0,25% (termasuk PPh Final)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Feature Set */}
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Set Faktor Qlib
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#0F131D] p-1 border border-[#E2E7F0] dark:border-[#232A3B]">
              {(['Alpha158', 'Alpha360'] as const).map((fs) => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => setFeatureSet(fs)}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    featureSet === fs
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {fs}
                </button>
              ))}
            </div>
          </div>

          {/* Universe is intentionally restricted to manual selection. */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Semesta Emiten BEI
            </label>
            <div className="rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2.5 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9]">
              {UNIVERSE_OPTIONS[0].label}
            </div>
          </div>

          {/* Top-K & N-Drop */}
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Top-K / N-Drop
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={5}
                max={60}
                value={topk}
                onChange={(e) => setTopk(Number(e.target.value) || 20)}
                title="Jumlah saham di portofolio (Top-K)"
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={nDrop}
                onChange={(e) => setNDrop(Number(e.target.value) || 4)}
                title="Saham dirotasi per hari (N-Drop)"
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          {/* LightGBM Learning Rate & Leaves */}
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Learning Rate / Leaves
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                step={0.01}
                min={0.01}
                max={0.2}
                aria-label="Learning rate"
                value={learningRate}
                onChange={(e) => setLearningRate(Number(e.target.value) || 0.05)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
              />
              <input
                type="number"
                min={15}
                max={255}
                aria-label="Jumlah leaves"
                value={numLeaves}
                onChange={(e) => setNumLeaves(Number(e.target.value) || 63)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          {/* Max Depth & Boost Rounds */}
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Depth / Rounds
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={3}
                max={12}
                aria-label="Kedalaman maksimum"
                value={maxDepth}
                onChange={(e) => setMaxDepth(Number(e.target.value) || 6)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
              />
              <input
                type="number"
                min={30}
                max={400}
                step={10}
                aria-label="Jumlah boosting rounds"
                value={numBoostRound}
                onChange={(e) => setNumBoostRound(Number(e.target.value) || 120)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-[#F8FAFC] dark:bg-[#0F131D] px-2 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          <div className="mt-4 sm:col-span-2 lg:col-span-6 rounded-lg border border-[#E2E7F0] dark:border-[#232A3B] bg-[#F8FAFC] dark:bg-[#0F131D] p-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
                <div className="flex-1">
                  <label htmlFor="qlib-issuer-search" className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                    Cari emiten berdasarkan kode atau nama
                  </label>
                  <input
                    id="qlib-issuer-search"
                    type="search"
                    value={issuerFilter}
                    onChange={(event) => setIssuerFilter(event.target.value)}
                    placeholder="Contoh: BBCA atau Bank Central"
                    className="w-full rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-white dark:bg-[#141824] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
                <div className="flex-1">
                  <label htmlFor="qlib-issuer-manual" className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                    Input kode manual (pisahkan koma atau spasi)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="qlib-issuer-manual"
                      type="text"
                      value={issuerInput}
                      onChange={(event) => setIssuerInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          addManualIssuers();
                        }
                      }}
                      placeholder="BBCA, BBRI, BMRI"
                      className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] dark:border-[#2B354B] bg-white dark:bg-[#141824] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      onClick={addManualIssuers}
                      disabled={!issuerInput.trim()}
                      className="rounded border border-[#CBD5E1] dark:border-[#2B354B] px-2 py-1 text-[11px] disabled:opacity-50"
                    >
                      Tambahkan
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8] sm:pt-5">
                  <span>{selectedIssuers.length} emiten dipilih</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIssuers([])}
                    disabled={selectedIssuers.length === 0}
                    className="rounded border border-[#CBD5E1] dark:border-[#2B354B] px-2 py-1 disabled:opacity-50"
                  >
                    Hapus pilihan
                  </button>
                </div>
              </div>
              <div className="max-h-56 overflow-y-auto rounded border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824]">
                {filteredIssuers.length > 0 ? (
                  filteredIssuers.map((issuer) => (
                    <label
                      key={issuer.symbol}
                      className="flex items-center gap-2 border-b border-[#E2E7F0] dark:border-[#232A3B] px-2.5 py-1.5 last:border-b-0 text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedIssuers.includes(issuer.symbol)}
                        onChange={() => toggleIssuer(issuer.symbol)}
                      />
                      <span className="font-mono font-semibold">{issuer.symbol}</span>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">{issuer.name}</span>
                    </label>
                  ))
                ) : (
                  <p className="px-3 py-4 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {status?.issuers?.length ? 'Emiten tidak ditemukan.' : 'Daftar emiten belum tersedia.'}
                  </p>
                )}
              </div>
              {selectedIssuers.length === 0 && (
                <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
                  Pilih setidaknya satu emiten. Tidak ada emiten yang diuji secara otomatis.
                </p>
              )}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E7F0] dark:border-[#232A3B] pb-2">
        {[
          { id: 'overview', label: 'Kurva Ekuitas & Kinerja Backtest', icon: TrendingUp },
          { id: 'factors', label: `Factor Mining (${activeRun?.config.featureSet ?? featureSet})`, icon: BarChart3 },
          { id: 'signals', label: `Sinyal Top-K Emiten BEI (${activeRun?.topPicks.length ?? 0})`, icon: Layers },
          { id: 'pipeline', label: 'Binary Store & Riwayat Eksperimen', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-[#141824] text-[#475569] dark:text-[#94A3B8] border border-[#E2E7F0] dark:border-[#232A3B] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Empty State if no run yet */}
      {!activeRun && activeTab !== 'pipeline' ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#2B354B] bg-white dark:bg-[#141824] p-8 text-center space-y-3">
          <Activity className="w-8 h-8 text-emerald-500 mx-auto" />
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            {storeReady
              ? 'Database Biner Qlib Siap — Jalankan Factor Mining & Backtest LightGBM'
              : 'Langkah 1: Pilih emiten lalu konversi ke Format Biner Qlib'}
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-xl mx-auto">
            {storeReady
              ? 'Pilih maksimal 50 emiten pada daftar manual di atas, lalu jalankan Factor Mining & Backtest untuk melatih LightGBM hanya pada pilihan tersebut.'
              : 'Pilih 1–50 emiten pada daftar atau input manual di atas, lalu konversi hanya histori OHLCV emiten terpilih menggunakan dump_bin.py.'}
          </p>
        </div>
      ) : null}

      {/* TAB 1: OVERVIEW & EQUITY CURVE */}
      {activeTab === 'overview' && activeRun && (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {[
              {
                label: 'Return Tahunan',
                value: `${activeRun.metrics.annualizedReturnPct >= 0 ? '+' : ''}${activeRun.metrics.annualizedReturnPct.toFixed(2)}%`,
                color: activeRun.metrics.annualizedReturnPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
              },
              {
                label: 'Excess vs Bench',
                value: `${activeRun.metrics.excessReturnPct >= 0 ? '+' : ''}${activeRun.metrics.excessReturnPct.toFixed(2)}%`,
                color: activeRun.metrics.excessReturnPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
              },
              {
                label: 'Sharpe Ratio',
                value: activeRun.metrics.sharpeRatio.toFixed(2),
                color: activeRun.metrics.sharpeRatio >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#0F172A] dark:text-white',
              },
              {
                label: 'Info Ratio',
                value: activeRun.metrics.informationRatio.toFixed(2),
                color: activeRun.metrics.informationRatio >= 0.5 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#0F172A] dark:text-white',
              },
              {
                label: 'Max Drawdown',
                value: `${activeRun.metrics.maxDrawdownPct.toFixed(2)}%`,
                color: 'text-rose-600 dark:text-rose-400',
              },
              {
                label: 'Test IC',
                value: activeRun.predictionQuality.testIc.toFixed(4),
                color: activeRun.predictionQuality.testIc > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400',
              },
              {
                label: 'Test Rank IC',
                value: activeRun.predictionQuality.testRankIc.toFixed(4),
                color: activeRun.predictionQuality.testRankIc > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400',
              },
              {
                label: 'Win Rate Harian',
                value: `${activeRun.metrics.winRatePct.toFixed(1)}%`,
                color: 'text-[#0F172A] dark:text-white',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-3"
              >
                <div className="text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#8C95AA]">{kpi.label}</div>
                <div className={`mt-1 font-mono text-sm font-bold ${kpi.color}`}>{kpi.value}</div>
              </div>
            ))}
          </div>

          {/* Equity Curve + Drawdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Kurva Ekuitas: Qlib {activeRun.config.featureSet} LightGBM vs Benchmark BEI (Indeks = 100)
                  </h3>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Periode Uji Out-of-Sample: {activeRun.dataSummary.testSegment[0]} s/d {activeRun.dataSummary.testSegment[1]} •{' '}
                    {activeRun.dataSummary.universeInstruments} emiten • Top-{activeRun.config.topk} / Drop-{activeRun.config.nDrop}
                  </p>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                  {activeRun.dataSummary.featureCount} Faktor
                </span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activeRun.equityCurve} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="qlibStratGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} minTickGap={24} />
                    <YAxis tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        fontSize: '11px',
                        color: '#F8FAFC',
                      }}
                    />
                    <ReferenceLine y={100} stroke="#64748B" strokeDasharray="3 3" />
                    <Area
                      type="monotone"
                      dataKey="strategyEquity"
                      name="Qlib LightGBM Top-K"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#qlibStratGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="benchmarkEquity"
                      name="Benchmark Semesta BEI"
                      stroke="#64748B"
                      strokeWidth={1.5}
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Monthly Returns & Split Info */}
            <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">
                  Kinerja Bulanan Out-of-Sample
                </h3>
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b border-[#E2E7F0] dark:border-[#232A3B] text-[#64748B] dark:text-[#8C95AA]">
                        <th className="py-1 text-left">Bulan</th>
                        <th className="py-1 text-right">Qlib</th>
                        <th className="py-1 text-right">Bench</th>
                        <th className="py-1 text-right">Excess</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeRun.monthlyReturns.map((m) => (
                        <tr key={m.month} className="border-b border-[#E2E7F0]/50 dark:border-[#232A3B]/50">
                          <td className="py-1 font-mono text-[#0F172A] dark:text-[#E2E8F0]">{m.month}</td>
                          <td
                            className={`py-1 text-right font-mono font-semibold ${
                              m.strategyReturnPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.strategyReturnPct >= 0 ? '+' : ''}
                            {m.strategyReturnPct.toFixed(2)}%
                          </td>
                          <td className="py-1 text-right font-mono text-[#64748B] dark:text-[#94A3B8]">
                            {m.benchmarkReturnPct >= 0 ? '+' : ''}
                            {m.benchmarkReturnPct.toFixed(2)}%
                          </td>
                          <td
                            className={`py-1 text-right font-mono font-semibold ${
                              m.excessReturnPct >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {m.excessReturnPct >= 0 ? '+' : ''}
                            {m.excessReturnPct.toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F131D] border border-[#E2E7F0] dark:border-[#232A3B] p-2.5 text-[11px] space-y-1">
                <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Pembagian Segmen DatasetH Qlib</div>
                <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                  <span>Train:</span>
                  <span className="font-mono">
                    {activeRun.dataSummary.trainSegment[0]} → {activeRun.dataSummary.trainSegment[1]}
                  </span>
                </div>
                <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                  <span>Validasi:</span>
                  <span className="font-mono">
                    {activeRun.dataSummary.validSegment[0]} → {activeRun.dataSummary.validSegment[1]}
                  </span>
                </div>
                <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                  <span>Uji (Test):</span>
                  <span className="font-mono">
                    {activeRun.dataSummary.testSegment[0]} → {activeRun.dataSummary.testSegment[1]}
                  </span>
                </div>
                <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                  <span>Avg Daily Turnover:</span>
                  <span className="font-mono">{activeRun.metrics.avgDailyTurnoverPct.toFixed(2)}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FACTOR MINING */}
      {activeTab === 'factors' && activeRun && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-1">
              Top 15 Faktor {activeRun.config.featureSet} Paling Berpengaruh (LightGBM Gain Share %)
            </h3>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-3">
              Menunjukkan faktor harga-volume mana dari {activeRun.dataSummary.featureCount} fitur yang paling banyak berkontribusi terhadap akurasi prediksi return saham BEI.
            </p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topFactorChartData} layout="vertical" margin={{ top: 4, right: 24, left: 40, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={72} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      fontSize: '11px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Bar dataKey="gainSharePct" name="Kontribusi Gain (%)" radius={[0, 4, 4, 0]}>
                    {topFactorChartData.map((entry, idx) => (
                      <Cell key={entry.name} fill={idx < 5 ? '#10B981' : '#38BDF8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4 overflow-x-auto">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-3">
              Peringkat 25 Faktor Utama ({activeRun.config.featureSet}) — IC, Rank IC, &amp; Interpretasi
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E2E7F0] dark:border-[#232A3B] text-[11px] text-[#64748B] dark:text-[#8C95AA]">
                  <th className="py-2 text-left">#</th>
                  <th className="py-2 text-left">Faktor Qlib</th>
                  <th className="py-2 text-right">Gain %</th>
                  <th className="py-2 text-right">IC</th>
                  <th className="py-2 text-right">Rank IC</th>
                  <th className="py-2 text-right">ICIR</th>
                  <th className="py-2 text-left pl-3">Penjelasan Singkat</th>
                </tr>
              </thead>
              <tbody>
                {activeRun.topFactors.map((f) => (
                  <tr key={f.name} className="border-b border-[#E2E7F0]/60 dark:border-[#232A3B]/60 hover:bg-[#F8FAFC] dark:hover:bg-[#1B2233]">
                    <td className="py-2 font-mono text-[#64748B]">{f.rank}</td>
                    <td className="py-2 font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{f.name}</td>
                    <td className="py-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {f.gainSharePct.toFixed(2)}%
                    </td>
                    <td
                      className={`py-2 text-right font-mono ${
                        f.ic >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {f.ic.toFixed(4)}
                    </td>
                    <td className="py-2 text-right font-mono text-sky-600 dark:text-sky-400">{f.rankIc.toFixed(4)}</td>
                    <td className="py-2 text-right font-mono text-[#475569] dark:text-[#CBD5E1]">{f.icir.toFixed(3)}</td>
                    <td className="py-2 pl-3 text-[11px] text-[#475569] dark:text-[#94A3B8]">{f.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TOP-K BEI SIGNALS */}
      {activeTab === 'signals' && activeRun && (
        <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4 overflow-x-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div>
              <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Peringkat Top-{activeRun.config.topk} Sinyal Saham BEI (Tanggal Sinyal: {activeRun.dataSummary.latestSignalDate})
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Diurutkan berdasarkan prediksi skor alpha tertinggi dari model Qlib LightGBM ({activeRun.config.featureSet}).
              </p>
            </div>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E2E7F0] dark:border-[#232A3B] text-[11px] text-[#64748B] dark:text-[#8C95AA]">
                <th className="py-2 text-left">Rank</th>
                <th className="py-2 text-left">Emiten</th>
                <th className="py-2 text-left">Sektor</th>
                <th className="py-2 text-right">Skor Alpha</th>
                <th className="py-2 text-right">Harga Terakhir</th>
                <th className="py-2 text-right">Mom 5H</th>
                <th className="py-2 text-right">Mom 20H</th>
                <th className="py-2 text-center">Sinyal</th>
              </tr>
            </thead>
            <tbody>
              {activeRun.topPicks.map((p) => (
                <tr key={p.symbol} className="border-b border-[#E2E7F0]/60 dark:border-[#232A3B]/60 hover:bg-[#F8FAFC] dark:hover:bg-[#1B2233]">
                  <td className="py-2 font-mono text-[#64748B]">#{p.rank}</td>
                  <td className="py-2">
                    <Link
                      to={`/stocks/${p.symbol}`}
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      {p.symbol}
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                    <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-[220px]">{p.name}</div>
                  </td>
                  <td className="py-2 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                    {p.sector}
                    {p.isSyariah && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        ISSI
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right font-mono font-semibold text-sky-600 dark:text-sky-400">
                    {p.predScore >= 0 ? '+' : ''}
                    {p.predScore.toFixed(5)}
                  </td>
                  <td className="py-2 text-right font-mono text-[#0F172A] dark:text-[#F1F5F9]">
                    {p.latestClose !== null ? formatIDR(p.latestClose) : '-'}
                  </td>
                  <td
                    className={`py-2 text-right font-mono ${
                      (p.momentum5dPct ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {p.momentum5dPct !== null ? `${p.momentum5dPct >= 0 ? '+' : ''}${p.momentum5dPct.toFixed(2)}%` : '-'}
                  </td>
                  <td
                    className={`py-2 text-right font-mono ${
                      (p.momentum20dPct ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {p.momentum20dPct !== null ? `${p.momentum20dPct >= 0 ? '+' : ''}${p.momentum20dPct.toFixed(2)}%` : '-'}
                  </td>
                  <td className="py-2 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        p.signal === 'STRONG OVERWEIGHT'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                      }`}
                    >
                      {p.signal}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: PIPELINE & HISTORY */}
      {activeTab === 'pipeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Detail Database Biner Qlib (dump_bin.py)
            </h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-[#E2E7F0]/60 dark:border-[#232A3B]/60">
                <span className="text-[#64748B]">Lokasi Biner:</span>
                <span className="font-mono text-[11px] text-[#0F172A] dark:text-[#E2E8F0] truncate max-w-[280px]">
                  {status?.store?.qlibDir ?? '-'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#E2E7F0]/60 dark:border-[#232A3B]/60">
                <span className="text-[#64748B]">Script Resmi Qlib:</span>
                <span className="font-mono text-[11px] text-[#0F172A] dark:text-[#E2E8F0] truncate max-w-[280px]">
                  {status?.environment?.dumpBinScript ?? '-'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#E2E7F0]/60 dark:border-[#232A3B]/60">
                <span className="text-[#64748B]">Total Emiten Terkonversi:</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {status?.store?.instrumentsCount ?? 0} Emiten
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#E2E7F0]/60 dark:border-[#232A3B]/60">
                <span className="text-[#64748B]">Total File Fitur (.day.bin):</span>
                <span className="font-mono">{(status?.store?.binFilesCount ?? 0).toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#64748B]">Semesta Tersedia:</span>
                <span className="font-mono text-[11px]">
                  {status?.store?.universes
                    ? Object.entries(status.store.universes)
                        .map(([k, v]) => `${k} (${v})`)
                        .join(', ')
                    : '-'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Riwayat Eksperimen Qlib Tersimpan
            </h3>
            {!status?.runs || status.runs.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Belum ada eksperimen tersimpan. Jalankan Factor Mining &amp; Backtest untuk menyimpan hasil pertama.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {status.runs.map((r) => (
                  <button
                    key={r.runId}
                    type="button"
                    onClick={() => handleLoadRun(r.runId)}
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                      activeRun?.runId === r.runId
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-[#E2E7F0] dark:border-[#232A3B] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2233]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      <span>
                        {r.featureSet} • {formatUniverseLabel(r.universe)} (Top-{r.topk})
                      </span>
                      <span
                        className={`font-mono ${
                          (r.annualizedReturnPct ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {(r.annualizedReturnPct ?? 0) >= 0 ? '+' : ''}
                        {(r.annualizedReturnPct ?? 0).toFixed(2)}% /thn
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      <span>
                        Rank IC: {(r.testRankIc ?? 0).toFixed(4)} • Sharpe: {(r.sharpeRatio ?? 0).toFixed(2)} • DD:{' '}
                        {(r.maxDrawdownPct ?? 0).toFixed(2)}%
                      </span>
                      <span className="font-mono">{r.createdAt ? r.createdAt.slice(0, 16).replace('T', ' ') : ''}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
