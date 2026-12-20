import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Dna,
  Download,
  FlaskConical,
  Gauge,
  Layers,
  Play,
  RefreshCw,
  Scale,
  X,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { useQuantLab } from '../context/QuantLabContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialLineChart, FinancialRadarChart } from '../components/charts/index.ts';
import {
  DNA_SCENARIOS,
  buildFinancialDnaIntelligence,
  classifyIndustryGroup,
  robustZ,
  type DnaScenarioId,
  type ExternalEvidenceInput,
  type PeerInput,
} from '../lib/financialDnaIntelligence.ts';

type PanelId = 'dna' | 'economic' | 'capital';
type BadgeTone = 'positive' | 'negative' | 'warning' | 'info' | 'neutral';

function fmt(v: number | null | undefined, suffix = ''): string {
  if (v == null || !Number.isFinite(v)) return 'INSUFFICIENT DATA';
  return `${v.toLocaleString('id-ID', { maximumFractionDigits: 2 })}${suffix}`;
}

function fmtPct(v: number | null | undefined): string {
  return fmt(v, '%');
}

function zTone(z: number | null): BadgeTone {
  if (z == null) return 'neutral';
  const a = Math.abs(z);
  return a >= 2.5 ? 'negative' : a >= 1.5 ? 'warning' : 'positive';
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface DrawerContent {
  title: string;
  kind: string;
  lines: Array<[string, string]>;
}

export function FinancialDnaEconomicRealityIntelligencePage({ symbol }: { symbol: string }) {
  const { stocks, overview, apiFetch } = useTerminal();
  const { setActiveSymbol } = useQuantLab();
  const [panel, setPanel] = useState<PanelId>('dna');
  const [mode, setMode] = useState<'REAL' | 'SIM'>('REAL');
  const [scenarioId, setScenarioId] = useState<DnaScenarioId>('A');
  const [windowYears, setWindowYears] = useState<string>('ALL');
  const [peerMode, setPeerMode] = useState<'sector' | 'LQ45' | 'topcap'>('sector');
  const [detail, setDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [runs, setRuns] = useState<any[]>([]);
  const [runStatus, setRunStatus] = useState<string | null>(null);
  const [pythonState, setPythonState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; message?: string; data?: any }>({ status: 'idle' });
  const [drawer, setDrawer] = useState<DrawerContent | null>(null);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);

  const isSim = mode === 'SIM';
  const effectiveSymbol = isSim ? 'SIM' : symbol.toUpperCase();

  useEffect(() => {
    if (isSim) return;
    let alive = true;
    setDetailLoading(true);
    setDetailError(null);
    fetchJson<any>(`/api/market/stocks/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setDetail(d); })
      .catch((e: any) => { if (alive) setDetailError(e?.message ?? 'Gagal memuat laporan keuangan.'); })
      .finally(() => { if (alive) setDetailLoading(false); });
    return () => { alive = false; };
  }, [symbol, isSim, refreshTick]);

  useEffect(() => {
    if (isSim) return;
    let alive = true;
    apiFetch<any>(`/api/v1/financial-dna/runs/${encodeURIComponent(symbol)}?limit=20`)
      .then((d) => { if (alive) setRuns(Array.isArray(d?.runs) ? d.runs : []); })
      .catch(() => { if (alive) setRuns([]); });
    return () => { alive = false; };
  }, [symbol, isSim, refreshTick, apiFetch]);

  const stock = useMemo(() => stocks.find((s) => s.symbol === effectiveSymbol) ?? null, [stocks, effectiveSymbol]);

  const peerInputs = useMemo<PeerInput[]>(() => {
    if (isSim) return DNA_SCENARIOS[scenarioId].peers;
    const targetSector = stock?.sectorName ?? detail?.asset?.sectorName ?? null;
    let pool = stocks.filter((s) => s.symbol !== effectiveSymbol);
    if (peerMode === 'sector' && targetSector) pool = pool.filter((s) => s.sectorName === targetSector);
    else if (peerMode === 'LQ45') pool = pool.filter((s) => (s.indicesMembership ?? []).includes('LQ45'));
    else pool = [...pool].sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0)).slice(0, 40);
    return pool.slice(0, 60).map((s) => ({
      symbol: s.symbol,
      name: s.name,
      sector: s.sectorName,
      features: {
        revenueGrowth: s.ratios?.revenueGrowthPct ?? null,
        grossMargin: s.ratios?.grossMarginPct ?? null,
        operatingMargin: s.ratios?.operatingMarginPct ?? null,
        netMargin: s.ratios?.netMarginPct ?? null,
      },
    }));
  }, [isSim, scenarioId, stocks, stock, detail, peerMode, effectiveSymbol]);

  const assembled = useMemo(() => {
    if (isSim) {
      const s = DNA_SCENARIOS[scenarioId];
      return {
        companyName: 'PT Simulasi Nusantara (fiktif)',
        sector: 'Industri Manufaktur (simulasi)',
        statements: s.statements,
        ratios: s.ratios,
        external: s.externalEvidence,
        classification: 'SIMULATED' as const,
      };
    }
    const statements = (detail?.financials?.statements ?? detail?.statements ?? []) as any[];
    const ratios = (detail?.financials?.ratios ?? detail?.ratios ?? []) as any[];
    return {
      companyName: detail?.asset?.name ?? stock?.name ?? effectiveSymbol,
      sector: detail?.asset?.sectorName ?? stock?.sectorName ?? null,
      statements,
      ratios,
      external: [] as ExternalEvidenceInput[],
      classification: 'DERIVED' as const,
    };
  }, [isSim, scenarioId, detail, stock, effectiveSymbol]);

  const windowedStatements = useMemo(() => {
    if (windowYears === 'ALL') return assembled.statements;
    const n = Number(windowYears);
    if (!Number.isFinite(n) || n <= 0) return assembled.statements;
    const years = Array.from(new Set(assembled.statements.map((s: any) => s.fiscalYear))).sort((a: number, b: number) => a - b);
    const keep = new Set(years.slice(-n));
    return assembled.statements.filter((s: any) => keep.has(s.fiscalYear));
  }, [assembled.statements, windowYears]);

  const result = useMemo(
    () =>
      buildFinancialDnaIntelligence({
        symbol: effectiveSymbol,
        companyName: assembled.companyName,
        sector: assembled.sector,
        statements: windowedStatements,
        ratios: assembled.ratios,
        peers: peerInputs,
        externalEvidence: assembled.external,
        industryGroup: classifyIndustryGroup(assembled.sector),
        dataClassification: assembled.classification,
        now: new Date().toISOString(),
      }),
    [effectiveSymbol, assembled, windowedStatements, peerInputs]
  );

  useEffect(() => {
    setLastRunAt(result.generatedAt);
    setPythonState({ status: 'idle' });
  }, [result.generatedAt]);

  const previousRun = runs.find((r) => r.outputJson?.kpis) ?? null;

  async function handleRunAndSave() {
    setRefreshTick((t) => t + 1);
    if (isSim) {
      setRunStatus('Analisis simulasi dijalankan ulang (tidak disimpan ke database).');
      return;
    }
    try {
      const confidence = result.kpis.evidenceCoveragePct >= 60 ? 'MEDIUM' : 'LOW';
      await apiFetch(`/api/v1/financial-dna/runs/${encodeURIComponent(effectiveSymbol)}`, {
        method: 'POST',
        body: JSON.stringify({
          periodLabel: result.provenance.period,
          engineVersion: result.methodologyVersion,
          modelVersion: result.methodologyVersion,
          inputRef: { symbol: effectiveSymbol, windowYears, peerMode, statementYears: result.years.map((y) => y.year), source: result.provenance.source },
          output: {
            kpis: result.kpis,
            integrated: { score: result.integrated.score, status: result.integrated.status, components: result.integrated.components, partial: result.integrated.partial },
            classification: result.engineC.classification,
            dnaDeviation: result.engineA.deviation.score,
            consistency: result.engineB.score,
            burden: result.engineC.burdenScore,
            findings: result.findings.map((f) => ({ rank: f.rank, severity: f.severity, whatHappened: f.whatHappened })),
          },
          confidence,
          limitations: result.guards,
        }),
      });
      setRunStatus('Analysis run tersimpan — dapat dibandingkan pada kunjungan berikutnya.');
      setRefreshTick((t) => t + 1);
    } catch {
      setRunStatus('Analisis dijalankan lokal; penyimpanan run gagal (backend/database tidak tersedia).');
    }
  }

  async function handleRunPython() {
    setPythonState({ status: 'loading' });
    try {
      const data = await apiFetch<any>(`/api/v1/financial-dna/evaluate-python`, {
        method: 'POST',
        body: JSON.stringify({ symbol: effectiveSymbol, statements: windowedStatements, ratios: assembled.ratios }),
      });
      setPythonState({ status: 'done', data, message: 'Python selesai.' });
    } catch (e: any) {
      setPythonState({ status: 'error', message: e?.message ?? 'Evaluasi Python tidak tersedia — perhitungan TypeScript tetap dipakai.' });
    }
  }

  function handleExport() {
    downloadJson(`financial-dna-${effectiveSymbol.toLowerCase()}-${result.generatedAt.slice(0, 10)}.json`, {
      symbol: effectiveSymbol,
      companyName: result.companyName,
      generatedAt: result.generatedAt,
      methodologyVersion: result.methodologyVersion,
      dataClassification: result.dataClassification,
      kpis: result.kpis,
      integrated: result.integrated,
      engineA: { deviation: result.engineA.deviation, features: result.engineA.features, peerSimilarity: result.engineA.peerSimilarity },
      engineB: result.engineB,
      engineC: result.engineC,
      findings: result.findings,
      guards: result.guards,
    });
  }

  const k = result.kpis;
  const deltaVsStored = (key: string): string => {
    const prev = previousRun?.outputJson?.kpis?.[key];
    const cur = (k as any)[key];
    if (prev == null || cur == null) return 'Δ vs run tersimpan: INSUFFICIENT DATA';
    const d = Math.round((cur - prev) * 10) / 10;
    return `Δ vs run tersimpan: ${d >= 0 ? '+' : ''}${d}`;
  };

  const heatmap = useMemo(() => {
    const years = result.years;
    return result.engineA.features
      .filter((f) => f.observations >= 3)
      .slice(0, 10)
      .map((f) => ({
        key: f.key,
        label: f.label,
        cells: years.map((_, i) => {
          const v = f.series[i];
          if (v == null) return null;
          const baseline = f.series.slice(0, i).filter((x): x is number => x != null);
          return robustZ(v, baseline).z;
        }),
      }));
  }, [result]);

  const capital = result.engineC;
  const growthOf = (get: (y: (typeof result.years)[number]) => number | null) =>
    result.years.map((y, i) => {
      if (i === 0) return null;
      const prev = result.years[i - 1];
      const cur = get(y);
      const prv = get(prev);
      return cur != null && prv ? ((cur - prv) / Math.abs(prv)) * 100 : null;
    });
  const revenueGrowthSeries = growthOf((y) => y.revenue);
  const capexGrowthSeries = growthOf((y) => y.capex);
  const latestYear = result.years[result.years.length - 1];

  function openFeatureDrawer(key: string) {
    const f = result.engineA.features.find((x) => x.key === key);
    if (!f) return;
    setDrawer({
      title: f.label,
      kind: `${f.category} · ${f.status}`,
      lines: [
        ['Formula', f.formula],
        ['Status', f.status === 'AVAILABLE' ? `${f.observations} observasi` : `UNAVAILABLE — ${f.unavailableReason}`],
        ['Nilai terkini', f.latestValue != null ? String(f.latestValue) : 'INSUFFICIENT DATA'],
        ['Baseline median (tahun sebelumnya)', f.baselineMedian != null ? String(f.baselineMedian) : 'INSUFFICIENT DATA'],
        ['Robust-Z', f.robustZ != null ? String(f.robustZ) : 'INSUFFICIENT DATA (baseline < 3 observasi)'],
        ['Deret historis', f.series.map((v, i) => `${result.years[i]?.year}: ${v ?? '—'}`).join(' · ')],
        ['Periode', result.provenance.period],
        ['Sumber', result.provenance.source],
      ],
    });
  }

  const panels: Array<{ id: PanelId; label: string; icon: typeof Dna }> = [
    { id: 'dna', label: 'A · Financial DNA & Fingerprint', icon: Dna },
    { id: 'economic', label: 'B · Economic vs Accounting Reality', icon: Scale },
    { id: 'capital', label: 'C · Hidden Capital Consumption', icon: Layers },
  ];

  return (
    <div className="space-y-4" data-testid="financial-dna-economic-reality">
      <Panel
        title="Financial DNA & Economic Reality Intelligence"
        subtitle="Module 02 — Advanced Financial Statement Intelligence: karakter finansial historis, dukungan aktivitas ekonomi, dan konsumsi modal tersembunyi dalam satu workflow."
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setMode('REAL')} className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${mode === 'REAL' ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>Data Aktual</button>
            <button type="button" onClick={() => setMode('SIM')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] ${mode === 'SIM' ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
              <FlaskConical className="w-3.5 h-3.5" /> SIMULATED
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Ticker (shared context M02)</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs font-mono min-w-[200px]" disabled={isSim} value={effectiveSymbol} onChange={(e) => setActiveSymbol(e.target.value)}>
              {!isSim && !stocks.some((s) => s.symbol === effectiveSymbol) && <option value={effectiveSymbol}>{effectiveSymbol}</option>}
              {(isSim ? [{ symbol: 'SIM', name: 'Skenario simulasi (fiktif)' }] : stocks).map((s: any) => (
                <option key={s.symbol} value={s.symbol}>{s.symbol} — {String(s.name).slice(0, 36)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Jendela baseline (tahun laporan)</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs" value={windowYears} onChange={(e) => setWindowYears(e.target.value)}>
              <option value="ALL">Semua tersedia</option>
              <option value="5">5 tahun terakhir</option>
              <option value="3">3 tahun terakhir</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Peer group</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs" value={peerMode} onChange={(e) => setPeerMode(e.target.value as any)}>
              <option value="sector">Sektor sama</option>
              <option value="LQ45">Indeks LQ45</option>
              <option value="topcap">Kapitalisasi terbesar</option>
            </select>
          </div>
          {isSim && (
            <div>
              <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Skenario simulasi</label>
              <select className="wt-input !py-1.5 !px-2.5 !text-xs" value={scenarioId} onChange={(e) => setScenarioId(e.target.value as DnaScenarioId)}>
                {(Object.keys(DNA_SCENARIOS) as DnaScenarioId[]).map((id) => <option key={id} value={id}>{DNA_SCENARIOS[id].label}</option>)}
              </select>
            </div>
          )}
          <button type="button" onClick={() => void handleRunAndSave()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">
            <Play className="w-3.5 h-3.5" /> Run Analysis{!isSim ? ' + Simpan' : ''}
          </button>
          <button type="button" onClick={() => void handleRunPython()} disabled={pythonState.status === 'loading'} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] disabled:opacity-50">
            <Gauge className="w-3.5 h-3.5" /> {pythonState.status === 'loading' ? 'Python…' : 'Verifikasi Python'}
          </button>
          <button type="button" onClick={handleExport} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)]">
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <div className="text-[10px] leading-relaxed text-[var(--wt-muted)] ml-auto text-right">
            <div>{result.companyName} · {result.sector ?? '—'} · {result.industryGroup}</div>
            <div>Periode laporan: {result.provenance.period} · Terakhir dihitung: {lastRunAt ? new Date(lastRunAt).toLocaleString('id-ID') : '—'}</div>
            <div>Data availability: {result.years.length} tahun · fitur DNA tersedia {result.engineA.features.filter((f) => f.status === 'AVAILABLE').length}/{result.engineA.features.length}</div>
          </div>
        </div>
        {runStatus && <div className="text-[10px] text-[var(--wt-muted)] mt-2">{runStatus}</div>}
        {pythonState.status === 'done' && pythonState.data && (
          <div className="mt-2 rounded-xl border border-[var(--wt-border)] px-3 py-2 text-[11px] text-[var(--wt-text)]">
            <span className="font-mono text-[10px] text-[var(--wt-muted)]">PYTHON · {pythonState.data.methodologyVersion} · </span>
            DNA deviation: {pythonState.data.dnaDeviation?.score ?? 'INSUFFICIENT DATA'} · Klasifikasi modal: {pythonState.data.capital?.classification} · Burden: {pythonState.data.capital?.burdenScore ?? '—'}
            <span className="text-[var(--wt-muted)]"> — paritas metodologi FDNA-CORE-v1 dengan TypeScript.</span>
          </div>
        )}
        {pythonState.status === 'error' && <div className="mt-2 text-[10px] text-[var(--wt-warning)]">{pythonState.message}</div>}
      </Panel>

      {isSim && (
        <div className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 px-4 py-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
          <div className="text-[11px] text-[var(--wt-text)]">
            <span className="font-bold">SIMULATED DATA — NOT ACTUAL MARKET INFORMATION.</span>{' '}
            {DNA_SCENARIOS[scenarioId].label}: {DNA_SCENARIOS[scenarioId].description} Seluruh angka adalah simulasi dan tidak pernah dicampur data aktual.
          </div>
        </div>
      )}
      {!isSim && detailError && (
        <div className="rounded-xl border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/10 px-4 py-3 text-[11px] text-[var(--wt-text)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--wt-negative)] shrink-0" />
          Laporan keuangan belum tersedia ({detailError}). Engine akan menampilkan INSUFFICIENT DATA untuk fitur yang tidak terukur.
        </div>
      )}
      {detailLoading && !isSim && <div className="text-[11px] text-[var(--wt-muted)] font-mono">Memuat laporan keuangan {symbol}…</div>}

      {/* ---------- KPI Overview ---------- */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <div title="Financial DNA Deviation: skor 0–100 rata-rata |robust-z| fitur DNA terbaru vs baseline expanding tahun-tahun sebelumnya (skala/4.5). Periode: tahun laporan terakhir.">
          <KpiMetric label="Financial DNA Deviation" value={k.dnaDeviation != null ? `${k.dnaDeviation}/100` : 'INSUFFICIENT DATA'} subValue={deltaVsStored('dnaDeviation')} tone={k.dnaDeviation == null ? 'warning' : k.dnaDeviation >= 55 ? 'negative' : k.dnaDeviation >= 35 ? 'warning' : 'positive'} />
        </div>
        <div title="Economic-Accounting Consistency: weighted mean komponen alignment (revenue-ekonomi, inventori, capex-kapasitas, kas internal, biaya-input). Butuh ≥2 komponen tersedia.">
          <KpiMetric label="Economic-Accounting Consistency" value={k.economicConsistency != null ? `${k.economicConsistency}/100` : 'INSUFFICIENT DATA'} subValue={deltaVsStored('economicConsistency')} tone={k.economicConsistency == null ? 'warning' : k.economicConsistency >= 65 ? 'positive' : k.economicConsistency >= 45 ? 'warning' : 'negative'} />
        </div>
        <div title="Growth Capital Efficiency: persentasi historis ΔEBITDA/IncrementalCapital perusahaan sendiri (atau mapping absolut bila histori pendek). Bukan probabilitas.">
          <KpiMetric label="Growth Capital Efficiency" value={k.growthCapitalEfficiency != null ? `${k.growthCapitalEfficiency}/100` : 'INSUFFICIENT DATA'} subValue={deltaVsStored('growthCapitalEfficiency')} tone="neutral" />
        </div>
        <div title="Hidden Reinvestment Burden: komposit gap pertumbuhan capex vs revenue + shortfall cash conversion of growth + negativitas FCF. 0–100.">
          <KpiMetric label="Hidden Reinvestment Burden" value={k.hiddenReinvestmentBurden != null ? `${k.hiddenReinvestmentBurden}/100` : 'INSUFFICIENT DATA'} subValue={deltaVsStored('hiddenReinvestmentBurden')} tone={k.hiddenReinvestmentBurden == null ? 'warning' : k.hiddenReinvestmentBurden >= 60 ? 'negative' : k.hiddenReinvestmentBurden >= 40 ? 'warning' : 'positive'} />
        </div>
        <div title="Evidence Coverage: proporsi fitur DNA yang dapat dihitung dari input yang benar-benar tersedia pada periode ini.">
          <KpiMetric label="Evidence Coverage" value={`${k.evidenceCoveragePct}%`} subValue={`${result.engineA.features.filter((f) => f.status === 'AVAILABLE').length}/${result.engineA.features.length} fitur DNA terukur`} tone={k.evidenceCoveragePct >= 60 ? 'positive' : 'warning'} />
        </div>
        <div title="Overall Intelligence Status: komposit DNA Stability (40%) + Economic Consistency (30%) + Growth Capital Efficiency (30%), dinormalisasi ulang atas komponen tersedia. Butuh DNA + ≥1 komponen lain.">
          <KpiMetric label="Overall Intelligence Status" value={result.integrated.status} subValue={result.integrated.score != null ? `Composite ${result.integrated.score}/100${result.integrated.partial ? ' (partial — ekonomi belum tersedia)' : ''}` : 'Komponen tidak memadai'} tone={result.integrated.status === 'Stable' ? 'positive' : result.integrated.status === 'Deteriorating' ? 'negative' : result.integrated.status === 'Insufficient Evidence' ? 'warning' : 'neutral'} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {panels.map((p) => {
          const Icon = p.icon;
          const active = panel === p.id;
          return (
            <button key={p.id} type="button" onClick={() => setPanel(p.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
              <Icon className="w-3.5 h-3.5" />{p.label}
            </button>
          );
        })}
      </div>

      {/* ================= ENGINE A ================= */}
      {panel === 'dna' && (
        <Panel title="Engine A — Financial DNA & Accounting Fingerprint" subtitle="Vektor perilaku multidimensional emiten vs baseline historisnya sendiri (expanding window, tanpa look-ahead). Deviation adalah statistik pola — bukan bukti fraud.">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <FinancialRadarChart
              title="Financial DNA Vector (terbaru vs baseline median)"
              subtitle="Ternormalisasi min–max histori fitur (0–100) agar bentuk pola terbaca lintas satuan."
              indicators={result.engineA.vector.map((v) => ({ name: v.label.slice(0, 18), max: 100 }))}
              series={[
                { name: 'Terbaru', values: result.engineA.vector.map((v) => v.latest), areaFill: true },
                { name: 'Baseline median', values: result.engineA.vector.map((v) => v.baseline) },
              ]}
              height={300}
              emptyMessage="INSUFFICIENT DATA — butuh ≥3 observasi per fitur."
            />
            <FinancialLineChart
              title="Historical DNA Deviation Timeline"
              subtitle="Skor per tahun vs baseline tahun-tahun sebelumnya (expanding, tanpa look-ahead)."
              labels={result.engineA.deviation.timeline.map((t) => String(t.year))}
              series={[{ name: 'DNA Deviation', values: result.engineA.deviation.timeline.map((t) => t.score) }]}
              emptyMessage="INSUFFICIENT DATA — butuh ≥4 tahun laporan untuk baseline robust."
              height={300}
            />
          </div>

          {result.engineA.deviation.changePoints.length > 0 && (
            <div className="mt-4 space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--wt-text)]">Change-Point Candidates (|robust-z| ≥ 3 pertama per fitur)</div>
              {result.engineA.deviation.changePoints.slice(0, 6).map((c, i) => (
                <div key={i} className="flex items-center gap-2 text-[11px] text-[var(--wt-muted)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--wt-negative)] shrink-0" />
                  <span className="font-mono shrink-0">FY{c.year}</span>
                  <span className="font-mono shrink-0">{c.feature}</span>
                  <span>z={c.robustZ}</span>
                  <span className="truncate">{c.detail}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4">
            <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Financial Behavior Heatmap — robust-z per tahun (merah ≥2.5 · amber ≥1.5)</div>
            <div className="overflow-auto">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left sticky left-0 bg-[var(--wt-surface)]">Fitur</th>{result.years.map((y) => <th key={y.year} className="p-2 text-center font-mono">FY{y.year}</th>)}</tr></thead>
                <tbody>
                  {heatmap.length === 0 && <tr><td colSpan={result.years.length + 1} className="p-2 text-[var(--wt-muted)]">INSUFFICIENT DATA</td></tr>}
                  {heatmap.map((row) => (
                    <tr key={row.key} className="border-b border-[var(--wt-border)]">
                      <td className="p-2 text-[var(--wt-text)] whitespace-nowrap sticky left-0 bg-[var(--wt-surface)]">{row.label}</td>
                      {row.cells.map((z, i) => (
                        <td key={i} className="p-2 text-center font-mono" style={{ background: z == null ? 'transparent' : Math.abs(z) >= 2.5 ? 'rgba(220,38,38,0.20)' : Math.abs(z) >= 1.5 ? 'rgba(245,158,11,0.16)' : 'rgba(16,185,129,0.10)' }}>
                          {z != null ? z.toFixed(1) : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 overflow-auto">
            <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Accounting Pattern Anomalies & Fitur DNA (klik baris untuk formula + deret)</div>
            <table className="w-full text-[11px]">
              <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Fitur</th><th className="p-2 text-left">Kategori</th><th className="p-2 text-right">Terbaru</th><th className="p-2 text-right">Baseline Median</th><th className="p-2 text-center">Robust-Z</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>
                {result.engineA.features.map((f) => (
                  <tr key={f.key} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => openFeatureDrawer(f.key)}>
                    <td className="p-2 text-[var(--wt-text)]">{f.label}<div className="text-[10px] font-mono text-[var(--wt-muted)]" title={f.formula}>{f.formula}</div></td>
                    <td className="p-2 text-[var(--wt-muted)]">{f.category}</td>
                    <td className="p-2 font-mono text-right">{f.latestValue != null ? fmt(f.latestValue) : '—'}</td>
                    <td className="p-2 font-mono text-right text-[var(--wt-muted)]">{f.baselineMedian != null ? fmt(f.baselineMedian) : '—'}</td>
                    <td className="p-2 text-center">{f.robustZ != null ? <StatusTextBadge label={String(f.robustZ)} tone={zTone(f.robustZ)} /> : '—'}</td>
                    <td className="p-2">{f.status === 'AVAILABLE' ? <StatusTextBadge label="AVAILABLE" tone="positive" /> : <span className="text-[10px] font-mono text-[var(--wt-muted)]" title={f.unavailableReason}>UNAVAILABLE</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
            <div>
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Peer Accounting Similarity — {result.engineA.peerSimilarity.peerCount} peer ({peerMode})</div>
              {result.engineA.peerSimilarity.status === 'OK' ? (
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Peer</th><th className="p-2 text-right">Similarity</th><th className="p-2 text-left">Catatan</th></tr></thead>
                  <tbody>
                    {result.engineA.peerSimilarity.peers.slice(0, 8).map((p) => (
                      <tr key={p.symbol} className="border-b border-[var(--wt-border)]">
                        <td className="p-2 font-mono">{p.symbol} <span className="text-[var(--wt-muted)] font-sans">{p.name}</span></td>
                        <td className="p-2 font-mono text-right">{p.similarity != null ? `${p.similarity}/100` : '—'}</td>
                        <td className="p-2 text-[var(--wt-muted)]">{p.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — {result.engineA.peerSimilarity.note}</div>
              )}
              <div className="text-[10px] text-[var(--wt-muted)] mt-1">{result.engineA.peerSimilarity.note} Fitur bersama: {result.engineA.peerSimilarity.comparedFeatures.join(', ') || '—'}.</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Unusual Financial Patterns (penjelasan kandidat — bukan kesimpulan)</div>
              {result.engineA.deviation.anomalies.length === 0 ? (
                <div className="text-[11px] text-[var(--wt-muted)]">Tidak ada fitur dengan |robust-z| ≥ 2.5 pada tahun terbaru.</div>
              ) : (
                <div className="space-y-2">
                  {result.engineA.deviation.anomalies.slice(0, 4).map((a) => (
                    <div key={a.feature} className="rounded-xl border border-[var(--wt-border)] px-3 py-2 text-[11px]">
                      <div className="flex items-center gap-2"><span className="font-semibold text-[var(--wt-text)]">{a.label}</span><StatusTextBadge label={`z ${a.robustZ}`} tone={zTone(a.robustZ)} /></div>
                      <div className="text-[var(--wt-muted)] mt-1">{a.direction}</div>
                      <div className="mt-1"><span className="text-[var(--wt-muted)]">Kandidat penjelasan: </span><span className="text-[var(--wt-text)]">{a.potentialExplanation}</span></div>
                      <div className="mt-0.5"><span className="text-[var(--wt-muted)]">Alternatif: </span><span className="text-[var(--wt-text)]">{a.alternativeExplanation}</span></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Panel>
      )}

      {/* ================= ENGINE B ================= */}
      {panel === 'economic' && (
        <Panel title="Engine B — Economic Reality vs Accounting Reality" subtitle="Angka tercatat diuji terhadap indikator aktivitas ekonomi yang benar-benar tersedia untuk industri ini. Estimasi tidak pernah disamarkan sebagai aktual.">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div>
              <FinancialBarChart
                title="Accounting vs Economic Divergence (gap pp per komponen)"
                subtitle="Gap positif = akuntansi tumbuh lebih cepat dari bukti ekonomi. Skor komponen = 100 − 4×|gap|."
                categories={result.engineB.components.map((c) => c.label.slice(0, 24))}
                series={[{ name: 'Gap (pp)', values: result.engineB.components.map((c) => c.gapPct), colorBySign: true }]}
                valueSuffix=" pp"
                emptyMessage="INSUFFICIENT DATA — komponen tidak terukur."
                height={230}
              />
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-[var(--wt-border)] p-3">
                <div className="text-[11px] font-semibold text-[var(--wt-text)]">Estimated Economic Revenue</div>
                <div className="text-[13px] font-mono text-[var(--wt-text)] mt-1">
                  {result.engineB.estimatedRevenue.value != null ? fmt(result.engineB.estimatedRevenue.value) : 'INSUFFICIENT DATA'}
                  {result.engineB.estimatedRevenue.gapPct != null && <span className="text-[var(--wt-muted)] text-[11px]"> · gap vs revenue tercatat {result.engineB.estimatedRevenue.gapPct}%</span>}
                </div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-0.5">{result.engineB.estimatedRevenue.label}</div>
                <ul className="mt-1.5 space-y-0.5">
                  {result.engineB.estimatedRevenue.assumptions.map((a, i) => <li key={i} className="text-[10px] text-[var(--wt-muted)]">• {a}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-[var(--wt-border)] p-3">
                <div className="text-[11px] font-semibold text-[var(--wt-text)]">Operational Evidence Coverage — {result.engineB.coveragePct}%</div>
                <div className="space-y-1 mt-1.5">
                  {result.engineB.requiredIndicators.map((r) => (
                    <div key={r.indicator} className="flex items-center gap-2 text-[10px]">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${r.available ? 'bg-[var(--wt-positive)]' : 'bg-[var(--wt-muted)]'}`} />
                      <span className="text-[var(--wt-text)] capitalize">{r.indicator}</span>
                      <span className="text-[var(--wt-muted)] truncate">{r.available ? r.source : 'UNAVAILABLE — belum terhubung'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-auto">
            <table className="w-full text-[11px]">
              <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Komponen Konsistensi</th><th className="p-2 text-right">Skor</th><th className="p-2 text-right">Bobot</th><th className="p-2 text-right">Gap</th><th className="p-2 text-right">Uncertainty</th><th className="p-2 text-left">Bukti (sumber · periode)</th></tr></thead>
            <tbody>
              {result.engineB.components.map((c) => (
                <tr key={c.key} className="border-b border-[var(--wt-border)]">
                  <td className="p-2 text-[var(--wt-text)]">{c.label}<div className="text-[10px]">{c.status === 'AVAILABLE' ? <StatusTextBadge label="AVAILABLE" tone="positive" /> : <StatusTextBadge label="UNAVAILABLE" tone="neutral" />}</div></td>
                  <td className="p-2 font-mono text-right">{c.score != null ? `${c.score}/100` : '—'}</td>
                  <td className="p-2 font-mono text-right text-[var(--wt-muted)]">{Math.round(c.weight * 100)}%</td>
                  <td className="p-2 font-mono text-right">{c.gapPct != null ? `${c.gapPct} pp` : '—'}</td>
                  <td className="p-2 font-mono text-right text-[var(--wt-muted)]">{c.uncertaintyPct != null ? `±${c.uncertaintyPct}%` : '—'}</td>
                  <td className="p-2 text-[var(--wt-muted)] max-w-[420px]">{c.evidence}</td>
                </tr>
              ))}
            </tbody>
            </table>
            <div className="text-[10px] text-[var(--wt-muted)] mt-1">
              {result.engineB.status === 'OK'
                ? `Consistency Score ${result.engineB.score}/100 = Σ(score × bobot) / Σ bobot atas komponen tersedia (bobot blueprint terdokumentasi di FDNA-CORE-v1).`
                : 'INSUFFICIENT DATA — butuh ≥2 komponen tersedia untuk menerbitkan skor. Komponen internal-derived saja tidak cukup.'}
            </div>
          </div>

          <div className="mt-4">
            <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Evidence Source Matrix (industri: {result.industryGroup})</div>
            <div className="text-[11px] text-[var(--wt-muted)]">
              Sumber eksternal per emiten (volume produksi/penjualan perusahaan, harga terealisasi) belum terhubung di WealthRio — komponen yang bergantung padanya berstatus UNAVAILABLE secara eksplisit di atas, bukan diisi proksi pasar sebagai fakta.
            </div>
          </div>
        </Panel>
      )}

      {/* ================= ENGINE C ================= */}
      {panel === 'capital' && (
        <Panel title="Engine C — Hidden Capital Consumption Detector" subtitle="Berapa modal tambahan yang dibutuhkan setiap unit pertumbuhan — dan apakah ia menghasilkan kas? EBITDA memakai depresiasi bila tersedia; bila tidak, basis dinyatakan eksplisit.">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <StatusTextBadge label={capital.classification} tone={capital.classification === 'Capital Efficient Growth' ? 'positive' : capital.classification === 'Cash-Consuming Growth' ? 'negative' : capital.classification === 'Insufficient Evidence' ? 'neutral' : 'warning'} />
            <span className="text-[11px] text-[var(--wt-muted)]">{capital.classificationReason}</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
            <KpiMetric label="Growth Capital Intensity" value={fmt(capital.latest?.growthCapitalIntensity ?? null)} subValue="ΔCapital / ΔRevenue (tahun terbaru)" tone="neutral" />
            <KpiMetric label="Cash Conversion of Growth" value={fmt(capital.latest?.cashConversionOfGrowth ?? null)} subValue="ΔCFO / ΔEBITDA (null bila ΔEBITDA ≤ 0)" tone="neutral" />
            <KpiMetric label="Growth Capital Efficiency" value={fmt(capital.latest?.growthCapitalEfficiency ?? null)} subValue="ΔEBITDA / ΔCapital" tone="neutral" />
            <KpiMetric label="FCF After Investment" value={fmt(capital.latest?.fcfAfterInvestment ?? null)} subValue="CFO − Capex (tahun terbaru)" tone={(capital.latest?.fcfAfterInvestment ?? 0) < 0 ? 'negative' : 'positive'} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <FinancialLineChart
              title="Revenue Growth vs Capex Growth (%)"
              subtitle="Capex yang tumbuh jauh di atas revenue menandai konsumsi modal yang meningkat."
              labels={result.years.map((y) => String(y.year))}
              series={[
                { name: 'Revenue growth %', values: revenueGrowthSeries },
                { name: 'Capex growth %', values: capexGrowthSeries },
              ]}
              yAxisSuffix="%"
              emptyMessage="INSUFFICIENT DATA — butuh ≥2 tahun revenue & capex."
              height={220}
            />
            <FinancialLineChart
              title="Growth Capital Efficiency Timeline"
              subtitle="ΔEBITDA per ΔCapital per tahun. Nilai negatif/null tidak dipaksakan menjadi rasio."
              labels={capital.series.map((s) => String(s.year))}
              series={[{ name: 'GCE', values: capital.series.map((s) => s.growthCapitalEfficiency) }]}
              emptyMessage="INSUFFICIENT DATA — ΔEBITDA/ΔCapital tidak terukur."
              height={220}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
            <FinancialBarChart
              title="Capex vs Depreciation"
              subtitle="Capex/Depreciation ≫ 1 adalah indikator awal reinvestment — bukan otomatis growth capex."
              categories={result.years.map((y) => String(y.year))}
              series={[
                { name: 'Capex', values: result.years.map((y) => y.capex) },
                { name: 'Depreciation', values: result.years.map((y) => y.depreciation) },
              ]}
              emptyMessage="INSUFFICIENT DATA — depresiasi tidak tersedia pada sumber existing."
              height={220}
            />
            <FinancialBarChart
              title="Maintenance vs Expansion Capex (ESTIMASI tahun terbaru)"
              subtitle={capital.maintenanceEstimate.method}
              categories={[`FY${latestYear?.year ?? '-'}`]}
              series={[
                { name: 'Maintenance (estimasi base)', values: [capital.maintenanceEstimate.base], stack: 'capex' },
                { name: 'Expansion (estimasi sisa)', values: [capital.maintenanceEstimate.expansionLatest], stack: 'capex' },
              ]}
              emptyMessage="UNAVAILABLE — capex historis < 2 tahun."
              height={220}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
            <div>
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Cash Burden Bridge (tahun terbaru): CFO → −Capex → −ΔWorkingCapital → FCF</div>
              <div className="space-y-1.5 text-[11px]">
                {[
                  ['CFO', capital.latest ? (latestYear?.cfo ?? null) : null, 'var(--wt-cyan)'],
                  ['− Capex', capital.latest?.incrementalCapex != null && latestYear?.capex != null ? -(latestYear.capex) : null, 'var(--wt-negative)'],
                  ['− ΔWorkingCapital', capital.latest?.incrementalWc != null ? -(capital.latest.incrementalWc) : null, 'var(--wt-warning)'],
                  ['= FCF After Investment', capital.latest?.fcfAfterInvestment ?? null, 'var(--wt-text)'],
                ].map(([label, v, color]) => (
                  <div key={String(label)} className="flex items-center gap-2">
                    <span className="w-44 shrink-0 text-[var(--wt-muted)]">{String(label)}</span>
                    <span className="flex-1 h-2 rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                      {typeof v === 'number' && <span className="block h-full" style={{ width: `${Math.min(100, Math.abs(v) / Math.max(1, Math.abs(latestYear?.cfo ?? 1)) * 100)}%`, background: String(color) }} />}
                    </span>
                    <span className="font-mono w-32 text-right text-[var(--wt-text)]">{typeof v === 'number' ? fmt(v) : 'UNAVAILABLE'}</span>
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-[var(--wt-muted)] mt-1">ΔWorkingCapital hanya bila piutang+persediaan−utang dagang lengkap; selain itu komponen dinyatakan UNAVAILABLE dan bridge memakai CFO−Capex saja.</div>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-[11px] font-semibold text-[var(--wt-text)]">Maintenance Capex Estimate (Low / Base / High)</div>
              <div className="grid grid-cols-3 gap-2 mt-2 text-center">
                {([['Low', capital.maintenanceEstimate.low], ['Base', capital.maintenanceEstimate.base], ['High', capital.maintenanceEstimate.high]] as Array<[string, number | null]>).map(([label, v]) => (
                  <div key={label} className="rounded-lg border border-[var(--wt-border)] px-2 py-2">
                    <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">{label}</div>
                    <div className="font-mono text-[13px] text-[var(--wt-text)]">{fmt(v)}</div>
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-[var(--wt-muted)] mt-2">{capital.maintenanceEstimate.method}</div>
              <div className="text-[10px] text-[var(--wt-muted)] mt-1">Confidence: {capital.maintenanceEstimate.confidence} · Basis klasifikasi: {capital.ebitdaBasis}</div>
            </div>
          </div>

          <div className="mt-4 overflow-auto">
            <table className="w-full text-[11px]">
              <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Tahun</th><th className="p-2 text-right">ΔRevenue</th><th className="p-2 text-right">ΔEBITDA*</th><th className="p-2 text-right">ΔCFO</th><th className="p-2 text-right">ΔCapex</th><th className="p-2 text-right">ΔWC</th><th className="p-2 text-right">Intensity</th><th className="p-2 text-right">Cash Conv.</th><th className="p-2 text-right">GCE</th><th className="p-2 text-right">FCF After</th><th className="p-2 text-right">Capex/Dep</th></tr></thead>
              <tbody>
                {capital.series.length === 0 && <tr><td colSpan={11} className="p-2 text-[var(--wt-muted)]">INSUFFICIENT DATA — butuh ≥2 tahun.</td></tr>}
                {capital.series.map((s) => (
                  <tr key={s.year} className="border-b border-[var(--wt-border)]">
                    <td className="p-2 font-mono">FY{s.year}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.deltaRevenue)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.deltaEbitdaProxy)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.deltaCfo)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.incrementalCapex)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.incrementalWc)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.growthCapitalIntensity)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.cashConversionOfGrowth)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.growthCapitalEfficiency)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.fcfAfterInvestment)}</td>
                    <td className="p-2 font-mono text-right">{fmt(s.capitalReinvestmentRatio)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-[10px] text-[var(--wt-muted)] mt-1">*ΔEBITDA hanya bila depresiasi tersedia; selain itu kolom kosong dan klasifikasi tidak memaksakan rasio berdenominator non-positif.</div>
          </div>
        </Panel>
      )}

      {/* ================= INTEGRATED FINDINGS ================= */}
      <Panel title="Integrated Financial Findings" subtitle="WHAT HAPPENED → WHY IT MATTERS → EVIDENCE → POTENTIAL EXPLANATION → ALTERNATIVE → CONFIDENCE → NEXT INVESTIGATION. Dicegah dari kesimpulan fraud otomatis.">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <StatusTextBadge label={`Overall: ${result.integrated.status}`} tone={result.integrated.status === 'Stable' ? 'positive' : result.integrated.status === 'Deteriorating' ? 'negative' : result.integrated.status === 'Insufficient Evidence' ? 'neutral' : 'warning'} />
          {result.integrated.score != null && <span className="text-[11px] text-[var(--wt-muted)]">Composite {result.integrated.score}/100 (DNA Stability 40% · Economic Consistency 30% · Growth Efficiency 30% — dinormalisasi atas komponen tersedia)</span>}
          <span className="text-[11px] text-[var(--wt-muted)]">
            {result.integrated.components.map((c) => `${c.label.split(' ')[0]}: ${c.score != null ? `${c.score}` : 'INSUFFICIENT DATA'}`).join(' · ')}
          </span>
        </div>
        {result.findings.length === 0 ? (
          <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-3">
            Tidak ada temuan material yang melewati ambang engine pada periode ini.{result.engineB.score == null ? ' Konsistensi ekonomi belum dapat dinilai (bukti eksternal belum terhubung) — itu dinyatakan sebagai keterbatasan, bukan temuan positif.' : ''}
          </div>
        ) : (
          <div className="space-y-3">
            {result.findings.map((f) => (
              <div key={f.rank} className="rounded-xl border border-[var(--wt-border)] p-3.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[var(--wt-muted)]">#{f.rank}</span>
                  <StatusTextBadge label={f.severity} tone={f.severity === 'HIGH' ? 'negative' : f.severity === 'MEDIUM' ? 'warning' : 'info'} />
                  <span className="text-[12px] font-semibold text-[var(--wt-text)]">{f.whatHappened}</span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-1.5 mt-2 text-[11px]">
                  <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Why it matters · </span><span className="text-[var(--wt-text)]">{f.whyItMatters}</span></div>
                  <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Evidence · </span><span className="text-[var(--wt-text)]">{f.evidence.join(' · ')}</span></div>
                  <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Potential explanation · </span><span className="text-[var(--wt-text)]">{f.potentialExplanation}</span></div>
                  <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Alternative explanation · </span><span className="text-[var(--wt-text)]">{f.alternativeExplanation}</span></div>
                  <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Confidence · </span><span className="text-[var(--wt-text)]">{f.confidence}</span></div>
                  <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Next investigation · </span><span className="text-[var(--wt-text)]">{f.nextInvestigation}</span></div>
                </div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1.5">Limitations: {f.limitations}</div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* ---------- Analysis history ---------- */}
      {!isSim && (
        <Panel title="Analysis Run History" subtitle="Run tersimpan per emiten (database). Δ pada KPI dihitung terhadap run tersimpan terbaru.">
          {runs.length === 0 ? (
            <div className="text-[11px] text-[var(--wt-muted)]">Belum ada run tersimpan. Klik “Run Analysis + Simpan” untuk menyimpan snapshot analisis ini.</div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Waktu</th><th className="p-2 text-left">Periode</th><th className="p-2 text-left">Versi</th><th className="p-2 text-right">DNA Dev</th><th className="p-2 text-right">Consistency</th><th className="p-2 text-right">Burden</th><th className="p-2 text-left">Klasifikasi Modal</th><th className="p-2 text-left">Confidence</th></tr></thead>
                <tbody>
                  {runs.slice(0, 10).map((r) => (
                    <tr key={r.id} className="border-b border-[var(--wt-border)]">
                      <td className="p-2 font-mono text-[10px]">{String(r.createdAt ?? '').slice(0, 19).replace('T', ' ')}</td>
                      <td className="p-2 font-mono text-[10px]">{r.periodLabel}</td>
                      <td className="p-2 font-mono text-[10px] text-[var(--wt-muted)]">{r.engineVersion}</td>
                      <td className="p-2 font-mono text-right">{fmt(r.outputJson?.dnaDeviation ?? null)}</td>
                      <td className="p-2 font-mono text-right">{fmt(r.outputJson?.consistency ?? null)}</td>
                      <td className="p-2 font-mono text-right">{fmt(r.outputJson?.burden ?? null)}</td>
                      <td className="p-2 text-[var(--wt-text)]">{String(r.outputJson?.classification ?? '—')}</td>
                      <td className="p-2"><StatusTextBadge label={String(r.confidence ?? 'LOW')} tone={r.confidence === 'MEDIUM' ? 'info' : 'warning'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <div className="text-[10px] text-[var(--wt-muted)] space-y-1">
        <div>Sumber: {result.provenance.source} | Metode: {result.provenance.method} | Periode: {result.provenance.period} | {result.generatedAt} | Klasifikasi: {result.dataClassification}</div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {result.guards.map((g) => <StatusTextBadge key={g} label={g} tone="warning" />)}
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" aria-label="Tutup detail" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(null)} />
          <div className="relative w-full max-w-[420px] h-full overflow-y-auto bg-[var(--wt-surface)] border-l border-[var(--wt-border)] p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{drawer.kind}</div>
                <div className="text-[13px] font-semibold text-[var(--wt-text)] mt-0.5">{drawer.title}</div>
              </div>
              <button type="button" onClick={() => setDrawer(null)} className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-muted)]"><X className="w-4 h-4" /></button>
            </div>
            <div className="mt-3 space-y-2">
              {drawer.lines.map(([kLabel, v]) => (
                <div key={kLabel} className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2">
                  <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">{kLabel}</div>
                  <div className="text-[11px] text-[var(--wt-text)] mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
