import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowRightLeft, BadgeDollarSign, Radar, RefreshCw } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import type { EChartsCoreOption } from '../lib/echartsLoader.ts';
import { Panel, KpiMetric, StatusTextBadge, EChartBox } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialLineChart } from '../components/charts/index.ts';
import {
  buildActivitySankey,
  buildCrossMarketIntelligence,
  buildCrossMarketVizInsights,
  buildDislocationSeries,
  buildLaggedCorrelations,
  buildSurpriseTimeline,
  type ReturnFrequency,
} from '../lib/crossMarketIntelligence.ts';

const SECTIONS = [
  { id: 'leadlag', label: 'Cross-Asset Lead-Lag', icon: Radar },
  { id: 'mispricing', label: 'Mispricing Radar', icon: BadgeDollarSign },
  { id: 'migration', label: 'Capital Migration', icon: ArrowRightLeft },
  { id: 'surprise', label: 'Expectation Surprise', icon: Activity },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

function InsightLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-[11px] leading-relaxed">
      <span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{label}: </span>
      <span className="text-[var(--wt-text)]">{value}</span>
    </div>
  );
}

export function CrossMarketIntelligenceCenterPage() {
  const { stocks, overview } = useTerminal();
  const navigate = useNavigate();
  const [section, setSection] = useState<SectionId>('leadlag');
  const [benchmark, setBenchmark] = useState<string>('^JKSE');
  const [lookback, setLookback] = useState<string>('120');
  const [maxLag, setMaxLag] = useState<string>('5');
  const [frequency, setFrequency] = useState<ReturnFrequency>('DAILY');
  const [dislocationAsset, setDislocationAsset] = useState<string>('');
  const [dislocationWindow, setDislocationWindow] = useState<string>('60');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [crossAssets, setCrossAssets] = useState<any | null>(null);
  const [macroBundle, setMacroBundle] = useState<any | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    Promise.allSettled([
      fetchJson<any>('/api/market/cross-assets?range=2y'),
      fetchJson<any>('/api/market/economic-calendar'),
      fetchJson<any>('/api/market/global-macro'),
    ]).then(([assetsRes, calRes, macroRes]) => {
      if (!alive) return;
      if (assetsRes.status === 'fulfilled') setCrossAssets(assetsRes.value);
      else setError('Seri lintas-aset tidak tersedia — sebagian analitik memakai proxy.');
      if (calRes.status === 'fulfilled') {
        const ev = (calRes.value as any)?.events;
        setCalendarEvents(Array.isArray(ev) ? ev : []);
      }
      if (macroRes.status === 'fulfilled') setMacroBundle(macroRes.value);
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [refreshTick]);

  const d = useMemo(
    () => buildCrossMarketIntelligence({ stocks, overview, crossAssets, macroBundle }),
    [stocks, overview, crossAssets, macroBundle]
  );
  const o = d.overview;

  const seriesList = useMemo<any[]>(
    () => (Array.isArray(crossAssets?.series) ? crossAssets.series.filter((s: any) => Array.isArray(s.bars) && s.bars.length >= 30) : []),
    [crossAssets]
  );
  const benchmarkOptions = seriesList.map((s: any) => s.symbol);
  const effectiveBenchmark = benchmarkOptions.includes(benchmark) ? benchmark : '^JKSE';

  const lagResult = useMemo(
    () => buildLaggedCorrelations({
      seriesList,
      benchmarkSymbol: effectiveBenchmark,
      lookbackSessions: Number(lookback) || 120,
      maxLag: Number(maxLag) || 5,
      frequency,
    }),
    [seriesList, effectiveBenchmark, lookback, maxLag, frequency]
  );

  const dislocationAssetOptions = seriesList.filter((s: any) => s.symbol !== effectiveBenchmark);
  const effectiveDislocationAsset = dislocationAsset || dislocationAssetOptions[0]?.symbol || '';
  const dislocation = useMemo(() => {
    const asset = seriesList.find((s: any) => s.symbol === effectiveDislocationAsset);
    const bench = seriesList.find((s: any) => s.symbol === effectiveBenchmark);
    if (!asset || !bench) return { points: [], current: null, methodology: 'INSUFFICIENT DATA — seri aset/benchmark tidak tersedia.' };
    return buildDislocationSeries({ assetBars: asset.bars, benchmarkBars: bench.bars, window: Number(dislocationWindow) || 60 });
  }, [seriesList, effectiveDislocationAsset, effectiveBenchmark, dislocationWindow]);

  const activitySankey = useMemo(() => {
    const base = buildActivitySankey({ stocks });
    if (sectorFilter === 'ALL') return base;
    const keep = new Set<string>([sectorFilter]);
    const nodes = base.nodes.filter((n) => n.level !== 'Sector' || keep.has(n.name));
    // Rebuild filtered view: only links touching the selected sector subtree.
    const sectorIssuers = new Set(base.links.filter((l) => l.source === sectorFilter).map((l) => l.target));
    const links = base.links.filter((l) => l.target === sectorFilter || l.source === sectorFilter || sectorIssuers.has(l.source));
    const nodeNames = new Set<string>();
    for (const l of links) { nodeNames.add(l.source); nodeNames.add(l.target); }
    return { ...base, nodes: nodes.filter((n) => nodeNames.has(n.name)), links };
  }, [stocks, sectorFilter]);

  const surprise = useMemo(() => {
    const bench = seriesList.find((s: any) => s.symbol === '^JKSE');
    return buildSurpriseTimeline({ calendarEvents, indexBars: bench?.bars ?? [] });
  }, [calendarEvents, seriesList]);

  const insights = useMemo(
    () => buildCrossMarketVizInsights({
      lagRows: lagResult.rows,
      dislocationCurrent: dislocation.current,
      dislocationPairLabel: `${effectiveDislocationAsset || '—'} vs ${effectiveBenchmark}`,
      activity: activitySankey,
      surprises: surprise.points,
    }),
    [lagResult, dislocation, effectiveDislocationAsset, effectiveBenchmark, activitySankey, surprise]
  );

  const sectorOptions = useMemo(() => [...new Set(stocks.map((s) => s.sectorName ?? 'Lainnya'))].sort(), [stocks]);

  const heatmapOption = useMemo<EChartsCoreOption>(() => {
    const lags = lagResult.rows[0]?.cells.map((c) => c.lag) ?? [];
    const data: any[] = [];
    lagResult.rows.forEach((row, yi) => {
      row.cells.forEach((cell, xi) => {
        data.push({ value: [xi, yi, cell.correlation], name: row.symbol, raw: { ...cell, symbol: row.symbol, label: row.label } });
      });
    });
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const raw = p?.data?.raw;
          if (!raw) return '';
          return `<b>${raw.symbol}</b> · lag ${raw.lag > 0 ? `+${raw.lag}` : raw.lag} sesi<br/>r = ${raw.correlation ?? 'INSUFFICIENT DATA'}<br/>CI 95%: [${raw.ciLow ?? '—'}, ${raw.ciHigh ?? '—'}] · n=${raw.n}<br/>p≈${raw.pApprox ?? '—'} ${raw.significantBonferroni ? '<b>(signifikan Bonferroni)</b>' : raw.significantRaw ? '(signifikan mentah)' : ''}`;
        },
      },
      grid: { left: 90, right: 70, top: 34, bottom: 44 },
      xAxis: {
        type: 'category',
        data: lags.map((l) => (l > 0 ? `+${l}` : `${l}`)),
        name: 'Lag (sesi) — positif = aset mendahului benchmark',
        nameLocation: 'middle', nameGap: 28,
        nameTextStyle: { color: '#8FA3BF', fontSize: 10 },
        axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category', inverse: true,
        data: lagResult.rows.map((r) => r.symbol),
        axisLabel: { color: '#E6EDF7', fontFamily: 'JetBrains Mono' },
        splitArea: { show: false },
      },
      visualMap: {
        min: -1, max: 1, calculable: true, orient: 'horizontal', left: 'center', bottom: 0,
        textStyle: { color: '#8FA3BF' },
        inRange: { color: ['#FF647C', '#1E293B', '#25D9F8'] },
      },
      series: [{
        type: 'heatmap',
        label: { show: true, fontSize: 8, color: '#E6EDF7', fontFamily: 'JetBrains Mono', formatter: (p: any) => (p.value[2] == null ? '—' : Number(p.value[2]).toFixed(2)) },
        emphasis: { itemStyle: { borderColor: '#E6EDF7', borderWidth: 1 } },
        data,
      }],
    } as EChartsCoreOption;
  }, [lagResult]);

  const activityOption = useMemo<EChartsCoreOption>(() => {
    const levelColor: Record<string, string> = { 'Asset Class (Board)': '#A78BFA', Sector: '#25D9F8', Issuer: '#21D6A3' };
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => p.dataType === 'edge'
          ? `<b>${p.data?.source} → ${p.data?.target}</b><br/>Trading value (proxy): Rp${Number(p.value).toLocaleString('id-ID')}`
          : `<b>${p.name}</b><br/>Level: ${p.data?.rawLevel ?? '-'}<br/><span style="opacity:.65">CAPITAL ACTIVITY PROXY — bukan aliran modal terkonfirmasi</span>`,
      },
      series: [{
        type: 'sankey',
        left: 8, right: 130, top: 14, bottom: 14,
        nodeWidth: 13, nodeGap: 10,
        layoutIterations: 20,
        emphasis: { focus: 'adjacency' },
        label: { color: '#E6EDF7', fontSize: 10, fontFamily: 'JetBrains Mono' },
        itemStyle: { borderWidth: 0 },
        lineStyle: { color: 'source', curveness: 0.5, opacity: 0.38 },
        data: activitySankey.nodes.map((n) => ({ name: n.name, itemStyle: { color: levelColor[n.level] ?? '#477BFF' }, rawLevel: n.level })),
        links: activitySankey.links.map((l) => ({ source: l.source, target: l.target, value: l.value })),
      }],
    } as EChartsCoreOption;
  }, [activitySankey]);

  return (
    <div className="space-y-4" data-testid="cross-market-intelligence-center">
      <Panel title="Cross-Market Intelligence Center" subtitle="Lintas pasar M01: lead-lag, mispricing, capital migration, surprise — satu halaman terpadu, evidence-based.">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
            <KpiMetric label="Relationships" value={String(o.activeRelationships)} subValue="Seri lintas-aset aktif" />
            <KpiMetric label="Significant Lead-Lag" value={String(o.significantLeadLag)} subValue="Uji Fisher-z multi-lag" tone={o.significantLeadLag > 0 ? 'positive' : 'warning'} />
            <KpiMetric label="Mispricing Candidates" value={String(o.highConfidenceMispricing)} subValue="Diskon valuasi vs sektor" />
            <KpiMetric label="Inflow Sectors" value={String(o.capitalInflowSectors)} subValue="Rotasi aktivitas positif" />
            <KpiMetric label="Outflow Sectors" value={String(o.capitalOutflowSectors)} subValue="Partisipasi melemah" />
            <KpiMetric label="Active Surprises" value={String(surprise.points.length || o.activeSurprises)} subValue={`${surprise.points.length} event kalender terukur`} tone={(surprise.points.length || o.activeSurprises) ? 'positive' : 'warning'} />
            <KpiMetric label="High Sensitivity" value={String(o.highSensitivityStocks)} subValue="Emiten |Δ| ≥ 2% terukur" tone={o.highSensitivityStocks > 0 ? 'neutral' : 'warning'} />
            <KpiMetric label="Validated Alpha" value={String(o.validatedAlpha)} subValue="Skor peluang ≥ 62" tone={o.validatedAlpha > 0 ? 'positive' : 'warning'} />
          </div>
          <div className="text-[10px] text-[var(--wt-muted)]">Data status: Local market {o.dataStatus.localMarketData} · External feeds {o.dataStatus.externalFeeds} · Consensus {o.dataStatus.consensus} · Broker flow {o.dataStatus.brokerFlow}.</div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Benchmark
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[150px]" value={effectiveBenchmark} onChange={(e) => setBenchmark(e.target.value)}>
                {benchmarkOptions.length === 0 && <option value="^JKSE">^JKSE (memuat…)</option>}
                {benchmarkOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Lookback (sesi)
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={lookback} onChange={(e) => setLookback(e.target.value)}>
                <option value="30">30</option><option value="60">60</option><option value="120">120</option><option value="250">250</option>
              </select>
            </label>
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Rentang lag
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={maxLag} onChange={(e) => setMaxLag(e.target.value)}>
                <option value="3">±3 sesi</option><option value="5">±5 sesi</option><option value="10">±10 sesi</option>
              </select>
            </label>
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Frekuensi return
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={frequency} onChange={(e) => setFrequency(e.target.value as ReturnFrequency)}>
                <option value="DAILY">Harian</option><option value="WEEKLY">Mingguan (ISO week)</option>
              </select>
            </label>
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Sektor (cross-filter)
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[170px]" value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
                <option value="ALL">Semua Sektor</option>
                {sectorOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setRefreshTick((t) => t + 1)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)]">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Seri
            </button>
            {loading && <span className="text-[10px] font-mono text-[var(--wt-muted)] pb-1.5">Memuat seri lintas-aset…</span>}
          </div>
          {error && <div className="text-[10px] text-[var(--wt-warning)]">{error}</div>}
          <div className="flex flex-wrap gap-2">{SECTIONS.map((s) => { const I = s.icon; const a = section === s.id; return <button key={s.id} type="button" onClick={() => setSection(s.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] ${a ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}><I className="w-3.5 h-3.5" />{s.label}</button>; })}</div>
          <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {d.provenance.source} · Metode: {d.provenance.method} · Periode: {d.provenance.period} · {d.generatedAt}</div>
        </div>
      </Panel>

      <Panel title={SECTIONS.find((s) => s.id === section)?.label ?? ''} subtitle="Section analitis (satu halaman).">
        <div className="p-4 space-y-3">
          {section === 'leadlag' && (
            <div className="space-y-3">
              <InsightLine label="Lead-lag candidates" value={insights.leadLag} />
              <InsightLine label="Counter-evidence" value={insights.counterEvidence} />
              <EChartBox
                option={heatmapOption}
                height={380}
                loading={loading}
                error={error}
                empty={lagResult.rows.length === 0}
                emptyMessage="INSUFFICIENT DATA — seri harga lintas-aset tidak tersedia."
                exportFilename="lagged-cross-correlation-heatmap"
                allowSvgExport
              />
              <div className="text-[10px] text-[var(--wt-muted)] leading-relaxed">{lagResult.methodology} Seri: {crossAssets?.fetchedAt ? `fetched ${crossAssets.fetchedAt}` : 'belum dimuat'} · benchmark {effectiveBenchmark} · {seriesList.length} aset tersedia.</div>
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Aset</th><th className="p-2 text-right">Lag Terbaik</th><th className="p-2 text-right">r</th><th className="p-2 text-center">CI 95%</th><th className="p-2 text-right">n</th><th className="p-2 text-right">p≈</th><th className="p-2 text-left">Signifikansi</th></tr></thead>
                  <tbody>
                    {lagResult.rows.length === 0 && <tr><td colSpan={7} className="p-2 text-[var(--wt-muted)]">INSUFFICIENT DATA</td></tr>}
                    {lagResult.rows.map((r) => (
                      <tr key={r.symbol} className="border-b border-[var(--wt-border)]">
                        <td className="p-2 font-mono">{r.symbol}<div className="text-[10px] font-sans text-[var(--wt-muted)]">{r.label}</div></td>
                        <td className="p-2 text-right font-mono">{r.bestLag ? (r.bestLag.lag > 0 ? `+${r.bestLag.lag}` : r.bestLag.lag) : '—'}</td>
                        <td className="p-2 text-right font-mono">{r.bestLag?.correlation ?? 'INSUFFICIENT DATA'}</td>
                        <td className="p-2 text-center font-mono text-[10px]">[{r.bestLag?.ciLow ?? '—'}, {r.bestLag?.ciHigh ?? '—'}]</td>
                        <td className="p-2 text-right font-mono">{r.bestLag?.n ?? '—'}</td>
                        <td className="p-2 text-right font-mono">{r.bestLag?.pApprox ?? '—'}</td>
                        <td className="p-2">{r.bestLag?.significantBonferroni ? <StatusTextBadge label="BONFERRONI" tone="positive" /> : r.bestLag?.significantRaw ? <StatusTextBadge label="MENTAH (raw)" tone="warning" /> : <span className="text-[var(--wt-muted)]">tidak signifikan</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <details className="text-[11px] text-[var(--wt-muted)]">
                <summary className="cursor-pointer">Proxy snapshot same-day (legacy, dipertahankan untuk konteks)</summary>
                <div className="mt-1">Tabel proxy lama: {d.leadLag.map((r, i) => `${r.source} → ${r.target} (r=${r.correlation == null ? 'N/A' : r.correlation.toFixed(2)}, lag ${r.optimalLag})`).join(' · ') || 'INSUFFICIENT DATA'}</div>
              </details>
            </div>
          )}

          {section === 'mispricing' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Pasangan dislocation vs {effectiveBenchmark}
                  <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[190px]" value={effectiveDislocationAsset} onChange={(e) => setDislocationAsset(e.target.value)}>
                    {dislocationAssetOptions.length === 0 && <option value="">INSUFFICIENT DATA</option>}
                    {dislocationAssetOptions.map((s: any) => <option key={s.symbol} value={s.symbol}>{s.symbol} — {s.label}</option>)}
                  </select>
                </label>
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Jendela rolling-Z
                  <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={dislocationWindow} onChange={(e) => setDislocationWindow(e.target.value)}>
                    <option value="20">20 sesi</option><option value="60">60 sesi</option><option value="120">120 sesi</option>
                  </select>
                </label>
                {dislocation.current && (
                  <StatusTextBadge
                    label={`${dislocation.current.regime} · z=${dislocation.current.rollingZ ?? '—'} · persentil ${dislocation.current.percentile ?? '—'}`}
                    tone={dislocation.current.regime === 'EXTREME' ? 'negative' : dislocation.current.regime === 'STRETCHED' ? 'warning' : dislocation.current.regime === 'NORMAL' ? 'positive' : 'neutral'}
                  />
                )}
              </div>
              <InsightLine label="Potential dislocation" value={insights.dislocation} />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                <FinancialLineChart
                  title="Normalized Spread (aset vs benchmark, rebased 100)"
                  labels={dislocation.points.map((p) => p.date.slice(5))}
                  series={[{ name: 'Spread index', values: dislocation.points.map((p) => p.spreadIndex) }]}
                  height={230}
                  loading={loading}
                  emptyMessage="INSUFFICIENT DATA — pasangan sesi tidak cukup untuk spread."
                />
                <FinancialLineChart
                  title="Rolling Z-Score (ambang: |z|≥2 STRETCHED · |z|≥3 EXTREME)"
                  labels={dislocation.points.map((p) => p.date.slice(5))}
                  series={[{ name: 'Rolling Z', values: dislocation.points.map((p) => p.rollingZ), areaFill: true }]}
                  height={230}
                  loading={loading}
                  emptyMessage="INSUFFICIENT DATA — butuh satu jendela penuh."
                />
              </div>
              <div className="text-[10px] text-[var(--wt-muted)]">{dislocation.methodology}</div>
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <div className="text-xs font-semibold text-[var(--wt-text)] px-3 pt-2">Mispricing Radar (proxy valuasi vs median pasar — dipertahankan)</div>
                <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-right">PER</th><th className="p-2 text-right">PBV</th><th className="p-2 text-right">PER Gap%</th><th className="p-2 text-right">ROE%</th><th className="p-2 text-left">Value Trap</th><th className="p-2 text-left">Class</th><th className="p-2 text-right">Score</th></tr></thead>
                  <tbody>{d.mispricing.map((r) => (<tr key={r.symbol} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => navigate(`/equity-research?symbol=${encodeURIComponent(r.symbol)}`)}><td className="p-2 font-mono">{r.symbol}</td><td className="p-2">{r.sector}</td><td className="p-2 text-right font-mono">{r.per?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.pbv?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.perGapPct?.toFixed(1) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.roePct?.toFixed(1) ?? 'N/A'}</td><td className="p-2">{r.valueTrapRisk}</td><td className="p-2">{r.classification}</td><td className="p-2 text-right font-mono">{r.opportunityScore?.toFixed(1) ?? 'N/A'}</td></tr>))}</tbody></table>
              </div>
            </div>
          )}

          {section === 'migration' && (
            <div className="space-y-3">
              <InsightLine label="Capital activity (proxy)" value={insights.migration} />
              <div className="rounded-xl border border-[var(--wt-border)] p-3" style={{ background: '#0B1322' }}>
                <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Capital Migration — CAPITAL ACTIVITY PROXY (Board → Sector → Issuer)</div>
                <div className="text-[10px] text-[var(--wt-muted)] mb-2">{activitySankey.note} Klik issuer untuk drill ke Modul 02.</div>
                <EChartBox
                  option={activityOption}
                  height={340}
                  loading={loading}
                  empty={activitySankey.nodes.length === 0}
                  emptyMessage="INSUFFICIENT DATA — snapshot trading value kosong."
                  exportFilename="capital-activity-proxy-sankey"
                  allowSvgExport
                  onChartClick={(p: any) => {
                    const name = String(p?.name ?? '');
                    if (stocks.some((s) => s.symbol === name)) navigate(`/equity-research?symbol=${encodeURIComponent(name)}`);
                  }}
                />
              </div>
              <FinancialBarChart categories={d.migration.slice(0, 8).map((m) => m.sector)} series={[{ name: 'Activity Share %', values: d.migration.slice(0, 8).map((m) => Number((m.activitySharePct ?? 0).toFixed(2))), color: '#D4A24C' }, { name: 'Avg Change %', values: d.migration.slice(0, 8).map((m) => Number((m.avgChangePct ?? 0).toFixed(2))), color: '#3B82F6' }]} height={280} />
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sector</th><th className="p-2 text-right">Activity Share%</th><th className="p-2 text-right">Avg Change%</th><th className="p-2 text-right">Breadth Up%</th><th className="p-2 text-left">Persistence</th><th className="p-2 text-left">Class</th></tr></thead>
                  <tbody>{d.migration.map((r) => (<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-right font-mono">{r.activitySharePct?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.avgChangePct?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.breadthUpPct?.toFixed(1) ?? 'N/A'}</td><td className="p-2">{r.persistence}</td><td className="p-2">{r.classification}</td></tr>))}</tbody></table>
              </div>
            </div>
          )}

          {section === 'surprise' && (
            <div className="space-y-3">
              <InsightLine label="Expectation surprise" value={insights.surprise} />
              <div className="text-[11px] text-[var(--wt-muted)]">{surprise.note}</div>
              {surprise.points.length === 0 ? (
                <div className="rounded-xl border border-[var(--wt-border)] p-3 text-[11px] text-[var(--wt-muted)]">
                  INSUFFICIENT DATA — tidak ada event kalender dengan forecast & actual numerik pada feed saat ini. Surprise tidak difabrikasi dari pergerakan harga.
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                  <table className="w-full text-[11px]">
                    <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Tanggal</th><th className="p-2 text-left">Event</th><th className="p-2 text-right">Expected</th><th className="p-2 text-right">Actual</th><th className="p-2 text-right">Surprise</th><th className="p-2 text-right">Reaksi Sesi-Kejadian</th><th className="p-2 text-right">+1 Sesi</th><th className="p-2 text-right">+5 Sesi</th></tr></thead>
                    <tbody>
                      {surprise.points.map((p) => (
                        <tr key={p.eventId} className="border-b border-[var(--wt-border)]">
                          <td className="p-2 font-mono text-[10px]">{p.date}</td>
                          <td className="p-2 text-[var(--wt-text)]">{p.title}<div className="text-[10px] text-[var(--wt-muted)]">{p.source}</div></td>
                          <td className="p-2 text-right font-mono">{p.expected}</td>
                          <td className="p-2 text-right font-mono">{p.actual}</td>
                          <td className="p-2 text-right font-mono font-semibold" style={{ color: p.surprisePct >= 0 ? '#21D6A3' : '#FF647C' }}>{p.surprisePct > 0 ? '+' : ''}{p.surprisePct}%</td>
                          <td className="p-2 text-right font-mono">{p.reaction0Pct != null ? `${p.reaction0Pct}%` : 'INSUFFICIENT DATA'}</td>
                          <td className="p-2 text-right font-mono">{p.reaction1Pct != null ? `${p.reaction1Pct}%` : '—'}</td>
                          <td className="p-2 text-right font-mono">{p.reactionPlus5Pct != null ? `${p.reactionPlus5Pct}%` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="text-[10px] text-[var(--wt-muted)]">Metode: surprise hanya dari forecast vs actual numerik kalender ekonomi existing; reaksi pasar = return IHSG sesi kejadian & sesudahnya (observasional — kalender bersamaan dapat mengontaminasi atribusi).</div>
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Integrated Alpha Opportunity Board" subtitle="Gabungan bukti 4 engine (proxy, transparan). Bukan sinyal beli/jual otomatis.">
        <div className="p-4 overflow-auto">
          <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-left">External Driver</th><th className="p-2 text-left">Mispricing</th><th className="p-2 text-left">Capital Migration</th><th className="p-2 text-left">Surprise Sensitivity</th><th className="p-2 text-right">Score</th><th className="p-2 text-left">Confidence</th><th className="p-2 text-left">Why Now / Risk</th></tr></thead>
            <tbody>{d.unified.map((r) => (<tr key={r.symbol} className="border-b border-[var(--wt-border)] align-top cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => navigate(`/equity-research?symbol=${encodeURIComponent(r.symbol)}`)}><td className="p-2 font-mono">{r.symbol}</td><td className="p-2">{r.sector}</td><td className="p-2">{r.externalDriver}</td><td className="p-2">{r.mispricing}</td><td className="p-2">{r.capitalMigration}</td><td className="p-2">{r.surpriseSensitivity}</td><td className="p-2 text-right font-mono">{r.combinedScore?.toFixed(1) ?? 'N/A'}</td><td className="p-2">{r.confidence}</td><td className="p-2">{r.whyNow} Risiko: {r.mainRisk}</td></tr>))}</tbody></table>
        </div>
      </Panel>
    </div>
  );
}
