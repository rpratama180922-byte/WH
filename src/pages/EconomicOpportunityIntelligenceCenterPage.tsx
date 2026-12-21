import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BarChart3, Factory, Landmark, LineChart, Newspaper, X } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import type { EChartsCoreOption } from '../lib/echartsLoader.ts';
import { Panel, KpiMetric, StatusTextBadge, EChartBox } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialLineChart, FinancialWaterfall } from '../components/charts/index.ts';
import {
  COMMODITY_OPTIONS,
  buildBottleneckMap,
  buildCommodityTornado,
  buildEconomicOpportunityIntelligence,
  buildEconomicVizInsights,
  buildExpectationWaterfall,
  buildNarrativeDiffusion,
  buildPolicyPropagation,
  type CommodityId,
  type EconomicVizInsight,
} from '../lib/economicOpportunityIntelligence.ts';

const TABS = [
  { id: 'policy', label: 'Policy-to-Market Impact Radar', icon: Landmark },
  { id: 'commodity', label: 'Commodity-to-Earnings Transmission', icon: BarChart3 },
  { id: 'expectation', label: 'Market Expectation Decomposition', icon: LineChart },
  { id: 'bottleneck', label: 'Economic Bottleneck Detector', icon: Factory },
  { id: 'narrative', label: 'Market Narrative Diffusion Tracker', icon: Newspaper },
] as const;

type TabId = (typeof TABS)[number]['id'];

const COLORS = {
  cyan: '#25D9F8',
  blue: '#477BFF',
  violet: '#A78BFA',
  emerald: '#21D6A3',
  amber: '#FFBD59',
  coral: '#FF647C',
};

interface DrawerContent {
  title: string;
  kind: string;
  lines: Array<[string, string]>;
}

function InsightPanel({ insight, title }: { insight: EconomicVizInsight; title: string }) {
  const rows: Array<[string, string]> = [
    ['Main Finding', insight.mainFinding],
    ['Economic Mechanism', insight.mechanism],
    ['Affected Sectors', insight.affectedSectors.join(' · ') || 'INSUFFICIENT DATA'],
    ['Top Exposed Issuers', insight.topExposedIssuers.join(' · ') || 'INSUFFICIENT DATA'],
    ['Positive Exposure', insight.positiveExposure],
    ['Negative Exposure', insight.negativeExposure],
    ['Confidence', insight.confidence],
    ['Invalidation Conditions', insight.invalidationConditions.join(' · ')],
  ];
  return (
    <div className="rounded-xl border border-[var(--wt-gold-border)] bg-[var(--wt-surface)] p-3">
      <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Key Insight Engine — {title}</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-1.5">
        {rows.map(([kLabel, v]) => (
          <div key={kLabel} className="text-[11px]"><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{kLabel}: </span><span className="text-[var(--wt-text)]">{v}</span></div>
        ))}
      </div>
    </div>
  );
}

function PropagationGraphSvg({ data, onNodeClick }: {
  data: ReturnType<typeof buildPolicyPropagation>;
  onNodeClick: (node: { id: string; label: string; sub: string; level: string }) => void;
}) {
  const W = 980; const H = 380;
  const pos = new Map<string, { x: number; y: number }>();
  data.columns.forEach((col, ci) => {
    col.nodes.forEach((n, i) => {
      pos.set(n.id, { x: 95 + ci * ((W - 190) / Math.max(1, data.columns.length - 1)), y: ((i + 1) * H) / (col.nodes.length + 1) });
    });
  });
  const levelColor = ['#A78BFA', '#25D9F8', '#477BFF', '#21D6A3', '#FFBD59'];
  const edgeColor = (style: string) => (style === 'MEASURED' ? COLORS.emerald : style === 'ESTIMATED' ? COLORS.amber : COLORS.violet);
  const totalNodes = data.columns.reduce((a, c) => a + c.nodes.length, 0);
  if (totalNodes === 0) return <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-4">INSUFFICIENT DATA — kalender ekonomi & snapshot tidak tersedia pada filter ini.</div>;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-[var(--wt-border)]" style={{ background: '#0B1322' }} role="img" aria-label="Policy impact propagation graph">
        {data.edges.map((e, i) => {
          const a = pos.get(e.source); const b = pos.get(e.target);
          if (!a || !b) return null;
          const mx = (a.x + b.x) / 2;
          return (
            <path key={i} d={`M ${a.x + 62} ${a.y} Q ${mx} ${a.y} ${mx} ${(a.y + b.y) / 2} T ${b.x - 62} ${b.y}`}
              fill="none" stroke={edgeColor(e.style)} strokeWidth={e.style === 'MEASURED' ? 2 : 1.4}
              strokeDasharray={e.style === 'MEASURED' ? undefined : '5 4'} opacity={0.85}>
              <title>{`${e.style}: ${e.label}`}</title>
            </path>
          );
        })}
        {data.columns.flatMap((col, ci) => col.nodes.map((n) => {
          const p = pos.get(n.id)!;
          return (
            <g key={n.id} transform={`translate(${p.x - 62},${p.y - 24})`} className="cursor-pointer" onClick={() => onNodeClick({ ...n, level: col.level })}>
              <rect width="124" height="48" rx="9" fill="#111A2B" stroke={levelColor[ci % levelColor.length]} strokeWidth={1.4} />
              <text x="62" y="20" textAnchor="middle" fontSize="9.5" fill="#E6EDF7" fontWeight="600">{n.label.length > 20 ? `${n.label.slice(0, 20)}…` : n.label}</text>
              <text x="62" y="35" textAnchor="middle" fontSize="8" fill="#8FA3BF">{n.sub.length > 26 ? `${n.sub.slice(0, 26)}…` : n.sub}</text>
              <title>{`${col.level}: ${n.label} — ${n.sub}`}</title>
            </g>
          );
        }))}
        {data.columns.map((col, ci) => (
          <text key={col.level} x={95 + ci * ((W - 190) / Math.max(1, data.columns.length - 1))} y={16} textAnchor="middle" fontSize="9" fill={levelColor[ci % levelColor.length]} fontWeight="700">
            {col.level.toUpperCase()}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap gap-3 mt-1 text-[10px] font-mono text-[var(--wt-muted)]">
        <span style={{ color: COLORS.emerald }}>— MEASURED (terobservasi snapshot)</span>
        <span style={{ color: COLORS.amber }}>┄ ESTIMATED (proxy)</span>
        <span style={{ color: COLORS.violet }}>┄ HYPOTHESIZED (asumsi kebijakan)</span>
        <span>klik node untuk detail</span>
      </div>
    </div>
  );
}

function BottleneckGraphSvg({ data }: { data: ReturnType<typeof buildBottleneckMap> }) {
  const W = 920; const H = 360;
  const layout: Record<string, { x: number; y: number }> = {
    IMPORT: { x: 110, y: 70 }, RAW: { x: 110, y: 170 }, ENERGY: { x: 110, y: 270 },
    LOGISTICS: { x: 330, y: 80 }, CAPACITY: { x: 330, y: 200 },
    SECTOR: { x: 560, y: 180 },
    DISTRIBUTION: { x: 790, y: 110 }, DEMAND: { x: 790, y: 250 },
  };
  const pos = new Map(data.nodes.map((n) => [n.id, layout[n.id] ?? { x: 460, y: 180 }]));
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-[var(--wt-border)]" style={{ background: '#0B1322' }} role="img" aria-label="Bottleneck dependency map">
        {data.edges.map((e, i) => {
          const a = pos.get(e.source); const b = pos.get(e.target);
          if (!a || !b) return null;
          return (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLORS.cyan} strokeWidth={0.8 + e.weight * 2.2} opacity={0.75}>
              <title>{`${e.source} → ${e.target} (bobot asumsi ${e.weight}): ${e.label}`}</title>
            </line>
          );
        })}
        {data.nodes.map((n) => {
          const p = pos.get(n.id) ?? { x: 460, y: 180 };
          const isSector = n.id === 'SECTOR';
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`}>
              <circle r={isSector ? 30 : 24} fill={isSector ? '#477BFF' : '#111A2B'} fillOpacity={isSector ? 0.85 : 1} stroke={isSector ? '#E6EDF7' : COLORS.cyan} strokeWidth={1.4} />
              <text textAnchor="middle" dy={-2} fontSize={8.5} fill="#E6EDF7" fontWeight="700">{n.id}</text>
              <text textAnchor="middle" dy={10} fontSize={7.5} fill="#8FA3BF">cent. {n.centrality ?? '—'}</text>
              <title>{`${n.label} — dependency weight ${n.dependencyWeight}, centrality ${n.centrality ?? 'INSUFFICIENT DATA'}`}</title>
            </g>
          );
        })}
      </svg>
      <div className="text-[10px] text-[var(--wt-muted)] mt-1">{data.profileLabel}. {data.note}</div>
    </div>
  );
}

export function EconomicOpportunityIntelligenceCenterPage() {
  const { stocks, overview } = useTerminal();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabId>('policy');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [commodityId, setCommodityId] = useState<CommodityId>('CRUDE');
  const [shockPct, setShockPct] = useState<number>(10);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [benchmarks, setBenchmarks] = useState<any | null>(null);
  const [citations, setCitations] = useState<Array<{ title?: string; url: string }>>([]);
  const [provenanceSummary, setProvenanceSummary] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [newsItems, setNewsItems] = useState<any[]>([]);
  const [loadingExt, setLoadingExt] = useState(false);
  const [extError, setExtError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerContent | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoadingExt(true);
    setExtError(null);
    const forceQ = refreshTick > 0 ? '?refresh=1' : '';
    Promise.allSettled([
      fetchJson<any>(`/api/market/global-macro${forceQ}`),
      fetchJson<any>('/api/market/economic-calendar'),
      fetchJson<any>('/api/smart-money/news'),
    ]).then(([macro, cal, news]) => {
      if (!alive) return;
      if (macro.status === 'fulfilled') {
        const d: any = macro.value;
        setQuotes(Array.isArray(d?.quotes) ? d.quotes : Array.isArray(d?.items) ? d.items : Array.isArray(d) ? d : []);
        setBenchmarks(d?.benchmarks ?? null);
        setCitations(Array.isArray(d?.citations) ? d.citations : []);
        setProvenanceSummary(typeof d?.provenanceSummary === 'string' ? d.provenanceSummary : null);
      }
      if (cal.status === 'fulfilled') {
        const d: any = cal.value;
        setCalendarEvents(Array.isArray(d?.events) ? d.events : []);
      }
      if (news.status === 'fulfilled') {
        const d: any = news.value;
        setNewsItems(Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.news) ? d.news : []);
      }
      if (macro.status === 'rejected' && cal.status === 'rejected') setExtError('Feed makro/kalender mengalami gangguan sementara.');
    }).finally(() => { if (alive) setLoadingExt(false); });
    return () => { alive = false; };
  }, [refreshTick]);

  const data = useMemo(
    () => buildEconomicOpportunityIntelligence({ stocks, overview, quotes, benchmarks, calendarEvents, newsItems }),
    [stocks, overview, quotes, benchmarks, calendarEvents, newsItems]
  );
  const o = data.overview;
  const ihsgChange = overview?.indices?.[0]?.changePct ?? null;

  const sectorOptions = useMemo(() => [...new Set(stocks.map((s) => s.sectorName ?? 'Lainnya'))].sort(), [stocks]);
  const effectiveSector = sectorFilter !== 'ALL' ? sectorFilter : (data.workspaces.commodityTransmission.sectorSensitivity[0]?.sector ?? 'ALL');

  const propagation = useMemo(
    () => buildPolicyPropagation({ calendarEvents, quotes, stocks, sectorFilter: effectiveSector, ihsgChangePct: ihsgChange }),
    [calendarEvents, quotes, stocks, effectiveSector, ihsgChange]
  );
  const tornado = useMemo(
    () => buildCommodityTornado({ stocks, commodityId, shockPct, quotes }),
    [stocks, commodityId, shockPct, quotes]
  );
  const waterfall = useMemo(
    () => buildExpectationWaterfall({ stocks, sectorFilter: effectiveSector, commodityId, quotes, benchmarks, ihsgChangePct: ihsgChange }),
    [stocks, effectiveSector, commodityId, quotes, benchmarks, ihsgChange]
  );
  const bottleneck = useMemo(() => buildBottleneckMap({ sector: effectiveSector }), [effectiveSector]);
  const narrative = useMemo(() => buildNarrativeDiffusion({ newsItems, stocks }), [newsItems, stocks]);
  const insights = useMemo(
    () => buildEconomicVizInsights({
      propagation, tornado: tornado.rows, tornadoCommodityLabel: tornado.commodity.label, shockPct,
      waterfall, bottleneck, narrativeThemes: narrative.themes, sectorFilter: effectiveSector,
    }),
    [propagation, tornado, shockPct, waterfall, bottleneck, narrative, effectiveSector]
  );

  const tornadoOption = useMemo<EChartsCoreOption>(() => {
    const rows = [...tornado.rows].sort((a, b) => Math.abs(a.ebitdaImpactPct ?? 0) - Math.abs(b.ebitdaImpactPct ?? 0));
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const raw = p?.data?.raw;
          if (!raw) return '';
          return `<b>${raw.symbol}</b> · ${raw.sector}<br/>EBITDA impact (est.): ${raw.ebitdaImpactPct ?? 'INSUFFICIENT DATA'}%<br/>Revenue: ${raw.revenueImpactPct ?? '—'}% · Cost: ${raw.costImpactPct ?? '—'}%<br/>FCF: ${raw.fcfImpactPct ?? 'INSUFFICIENT DATA'}%<br/>FX per +1% USDIDR: ${raw.fxSensitivityPctPer1Pct ?? '—'}%<br/><span style="opacity:.65">${raw.basis}</span>`;
        },
      },
      xAxis: { type: 'value', name: 'EBITDA impact % (skenario)', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
      yAxis: { type: 'category', inverse: true, axisLabel: { color: '#E6EDF7', fontFamily: 'JetBrains Mono' }, axisLine: { lineStyle: { color: '#22304F' } } },
      series: [{
        type: 'bar',
        itemStyle: { borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: '#E6EDF7', fontFamily: 'JetBrains Mono', formatter: (p: any) => `${p.value}%` },
        data: rows.map((r) => ({
          value: r.ebitdaImpactPct ?? 0,
          itemStyle: { color: (r.ebitdaImpactPct ?? 0) >= 0 ? COLORS.emerald : COLORS.coral },
          raw: r,
        })),
      }],
    } as EChartsCoreOption;
  }, [tornado.rows]);

  const diffusionOption = useMemo(() => {
    const dates = [...new Set(narrative.themes.flatMap((t) => t.byDay.map((d) => d.date)))].sort().slice(-30);
    const series = narrative.themes.filter((t) => t.mentions > 0).slice(0, 4).map((t) => {
      const byDate = new Map(t.byDay.map((d) => [d.date, d.count]));
      return { name: t.label, values: dates.map((d) => byDate.get(d) ?? 0) };
    });
    return { dates, series };
  }, [narrative]);

  return (
    <div className="space-y-4" data-testid="economic-opportunity-intelligence-center">
      <Panel title="Economic Opportunity Intelligence Center" subtitle="Workspace intelijen makro & komoditas terintegrasi: data internet live (Yahoo, Frankfurter, World Bank, Google Search) + AI Rational Benchmark.">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Economic Opportunity Score" value={o.economicOpportunityScore == null ? '—' : o.economicOpportunityScore.toFixed(1)} subValue="Komposit pasar & katalis" tone="positive" />
            <KpiMetric label="Policy Impact Exposure" value={String(o.policyImpactExposure)} subValue={benchmarks?.biRatePct != null ? `BI-Rate ${Number(benchmarks.biRatePct).toFixed(2)}% · IHK ${Number(benchmarks.inflationPct ?? 2.35).toFixed(2)}%` : 'Kalender Kebijakan RI'} tone="neutral" />
            <KpiMetric label="Commodity Sensitivity" value={String(o.commoditySensitivityExposure)} subValue={`${quotes.filter((q) => q.category === 'COMMODITY').length} komoditas aktif`} tone="positive" />
            <KpiMetric label="Market Expectation Gap" value={String(o.marketExpectationGap)} subValue="Spread ROE vs Earnings Yield" tone="neutral" />
            <KpiMetric label="Bottleneck / Narrative" value={String(o.industryBottleneckRisk)} subValue={`Narasi: ${newsItems.length} katalis · ${o.narrativeMomentum}`} tone="warning" />
          </div>
          {benchmarks?.macroSummaryId && (
            <div className="rounded-lg border border-[var(--wt-gold-border)] bg-[var(--wt-blue-soft)]/40 px-3 py-2 text-[11px] text-[var(--wt-text)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] uppercase text-[var(--wt-gold-text)] mr-2">[{benchmarks.provenance ?? 'AI_BENCHMARK'}]</span>
                <span>{benchmarks.macroSummaryId}</span>
              </div>
              {citations.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[10px]">
                  <span className="text-[var(--wt-muted)]">Referensi web:</span>
                  {citations.slice(0, 3).map((c, idx) => (
                    <a key={idx} href={c.url} target="_blank" rel="noreferrer" className="underline text-[var(--wt-blue)] hover:opacity-80">
                      {c.title ? c.title.slice(0, 26) : `Sumber ${idx + 1}`}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Emerging Themes ({quotes.length ? 'Live + Benchmark' : 'Snapshot'})</div><div className="flex flex-wrap gap-2">{o.emergingThemes.map((t) => (<span key={t} className="px-2 py-1 rounded-md bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)]">{t}</span>))}</div></div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-positive)] mb-2">Potential Beneficiaries</div>{o.beneficiaryIssuers.map((x) => (<div key={x.symbol} className="text-[11px] text-[var(--wt-muted)]"><span className="font-mono text-[var(--wt-text)]">{x.symbol}</span> · {x.reason}</div>))}</div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-negative)] mb-2">Vulnerable / Watchlist</div>{o.vulnerableIssuers.map((x) => (<div key={x.symbol} className="text-[11px] text-[var(--wt-muted)]"><span className="font-mono text-[var(--wt-text)]">{x.symbol}</span> · {x.reason}</div>))}<div className="mt-2 text-[10px] text-[var(--wt-muted)]">Cakupan aktif: {o.uncertaintyWatchlist.join(' · ')}</div></div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Sektor (cross-filter semua workspace)
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[190px]" value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
                <option value="ALL">Semua Sektor (otomatis: {effectiveSector})</option>
                {sectorOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setRefreshTick((t) => t + 1)} disabled={loadingExt} className="px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)]">Sinkronkan Internet &amp; AI Benchmark</button>
            {loadingExt && <span className="text-[10px] font-mono text-[var(--wt-muted)] pb-1.5">Menarik data internet, Google Search &amp; AI Benchmark…</span>}
            {!loadingExt && provenanceSummary && <span className="text-[10px] font-mono text-[var(--wt-muted)] pb-1.5">{provenanceSummary}</span>}
          </div>
          {extError && <div className="text-[10px] text-[var(--wt-warning)] flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{extError}</div>}
          <div className="flex flex-wrap gap-2">{TABS.map((t) => { const Icon = t.icon; const active = tab === t.id; return <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'}`}><Icon className="w-3.5 h-3.5" />{t.label}</button>; })}</div>
          <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {data.provenance.source} · Metode: {data.provenance.method} · Periode: {data.provenance.period} · {data.generatedAt}</div>
        </div>
      </Panel>

      <Panel title={TABS.find((t) => t.id === tab)?.label ?? 'Workspace'} subtitle="Workspace analitis dalam satu halaman (tidak ada menu terpisah).">
        <div className="p-4 space-y-3">
          {tab === 'policy' && (
            <div className="space-y-3">
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.policyRadar.note} Jalur di bawah dibangun dari kalender ekonomi existing (tanggal, status, dampak sektor teramati) — tautan event→variabel tetap hipotesis sampai variabel bergerak terobservasi.</div>
              <PropagationGraphSvg
                data={propagation}
                onNodeClick={(node) => setDrawer({
                  title: node.label,
                  kind: node.level,
                  lines: [
                    ['Level', node.level],
                    ['Detail', node.sub],
                    ['Tanggal/sumber', node.level.includes('Event') ? (propagation.events.find((e) => node.label.startsWith(e.title.slice(0, 20)))?.date ?? 'lihat tabel event') : 'Snapshot pasar/global-macro existing'],
                    ['Catatan', propagation.sensitivityNote],
                  ],
                })}
              />
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <div className="text-xs font-semibold text-[var(--wt-text)] px-3 pt-2">Event Kalender Ekonomi (pemicu propagasi)</div>
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Tanggal</th><th className="text-left p-2">Event</th><th className="text-left p-2">Status</th><th className="text-left p-2">Impact</th></tr></thead>
                  <tbody>
                    {propagation.events.length === 0 && <tr><td colSpan={4} className="p-2 text-[var(--wt-muted)]">INSUFFICIENT DATA — tidak ada event relevan sektor terpilih.</td></tr>}
                    {propagation.events.map((e) => (
                      <tr key={e.id} className="border-b border-[var(--wt-border)]"><td className="p-2 font-mono">{e.date}</td><td className="p-2 text-[var(--wt-text)]">{e.title}</td><td className="p-2"><StatusTextBadge label={e.status} tone={e.status === 'SUDAH_RILIS' ? 'positive' : 'warning'} /></td><td className="p-2"><StatusTextBadge label={e.impactLevel} tone={e.impactLevel === 'HIGH' ? 'negative' : 'info'} /></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <InsightPanel insight={insights.policy} title="Policy Impact Propagation" />
            </div>
          )}

          {tab === 'commodity' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Komoditas
                  <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[190px]" value={commodityId} onChange={(e) => setCommodityId(e.target.value as CommodityId)}>
                    {COMMODITY_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Skenario harga (%): <span className="text-[var(--wt-text)] font-bold">{shockPct > 0 ? '+' : ''}{shockPct}%</span>
                  <input type="range" min={-30} max={30} step={5} value={shockPct} onChange={(e) => setShockPct(Number(e.target.value))} className="block w-[220px] mt-1.5 accent-[#FFBD59]" />
                </label>
                <div className="flex gap-1.5 pb-0.5">
                  {[-20, -10, 10, 20].map((v) => (
                    <button key={v} type="button" onClick={() => setShockPct(v)} className={`px-2 py-1 rounded-md border text-[10px] font-mono ${shockPct === v ? 'border-[var(--wt-gold-border)] text-[var(--wt-text)] bg-[var(--wt-blue-soft)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>{v > 0 ? `+${v}%` : `${v}%`}</button>
                  ))}
                </div>
                <span className="text-[10px] font-mono text-[var(--wt-muted)] pb-1">
                  Referensi pasar: {tornado.commodity.label} {tornado.referenceChangePct != null ? `${tornado.referenceChangePct > 0 ? '+' : ''}${tornado.referenceChangePct}% (terobservasi)` : 'INSUFFICIENT DATA'} · USD/IDR {data.workspaces.commodityTransmission.macro.usdIdr ?? 'INSUFFICIENT DATA'} · IHSG {data.workspaces.commodityTransmission.macro.ihsgChangePct ?? 'INSUFFICIENT DATA'}%
                </span>
              </div>
              {tornado.status === 'UNAVAILABLE' ? (
                <div className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-3 py-3 text-[11px] text-[var(--wt-text)] flex gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0" />{tornado.note}
                </div>
              ) : (
                <>
                  <EChartBox
                    option={tornadoOption}
                    height={340}
                    loading={loadingExt}
                    empty={tornado.rows.length === 0}
                    emptyMessage="INSUFFICIENT DATA — tidak ada emiten sektor terpetakan untuk komoditas ini."
                    exportFilename="commodity-sensitivity-tornado"
                    allowSvgExport
                    onChartClick={(p: any) => { const sym = p?.data?.raw?.symbol; if (sym) navigate(`/equity-research?symbol=${encodeURIComponent(sym)}`); }}
                  />
                  <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                    <table className="w-full text-[11px]">
                      <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Issuer</th><th className="text-right p-2">Revenue %</th><th className="text-right p-2">Cost %</th><th className="text-right p-2">EBITDA % (est.)</th><th className="text-right p-2">FCF % (est.)</th><th className="text-right p-2">FX per +1%</th><th className="text-left p-2">Basis koefisien</th></tr></thead>
                      <tbody>
                        {tornado.rows.map((r) => (
                          <tr key={r.symbol} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => navigate(`/equity-research?symbol=${encodeURIComponent(r.symbol)}`)}>
                            <td className="p-2 font-mono text-[var(--wt-text)]">{r.symbol}<div className="text-[10px] font-sans text-[var(--wt-muted)]">{r.sector}</div></td>
                            <td className="p-2 text-right font-mono">{r.revenueImpactPct ?? '—'}</td>
                            <td className="p-2 text-right font-mono">{r.costImpactPct ?? '—'}</td>
                            <td className="p-2 text-right font-mono font-semibold" style={{ color: (r.ebitdaImpactPct ?? 0) >= 0 ? COLORS.emerald : COLORS.coral }}>{r.ebitdaImpactPct ?? 'INSUFFICIENT DATA'}</td>
                            <td className="p-2 text-right font-mono">{r.fcfImpactPct ?? 'INSUFFICIENT DATA'}</td>
                            <td className="p-2 text-right font-mono text-[var(--wt-muted)]">{r.fxSensitivityPctPer1Pct ?? '—'}</td>
                            <td className="p-2 text-[var(--wt-muted)] max-w-[260px]">{r.basis}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="text-[10px] text-[var(--wt-muted)]">{tornado.note} Klik baris/bubble untuk drill ke Modul 02 emiten.</div>
                </>
              )}
              <InsightPanel insight={insights.commodity} title="Commodity Sensitivity (skenario)" />
            </div>
          )}

          {tab === 'expectation' && (
            <div className="space-y-3">
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.expectationDecomposition.note} Waterfall di bawah adalah dekomposisi konstruksi dari perubahan terobservasi (bukan konsensus analis).</div>
              {waterfall.status === 'OK' ? (
                <>
                  <FinancialWaterfall
                    title={`Expectation Decomposition — ${effectiveSector}`}
                    subtitle="Baseline 100 → kontribusi makro/komoditas/FX (terobservasi × koefisien hipotesis) → residual industri → revised."
                    steps={waterfall.steps}
                    valueFormatter={(v: number) => `${v.toFixed(1)}`}
                    height={300}
                  />
                  <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                    <table className="w-full text-[11px]">
                      <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Komponen</th><th className="text-right p-2">Kontribusi (poin)</th><th className="text-left p-2">Basis & status</th></tr></thead>
                      <tbody>
                        {waterfall.components.map((c) => (
                          <tr key={c.key} className="border-b border-[var(--wt-border)]">
                            <td className="p-2 text-[var(--wt-text)]">{c.label}</td>
                            <td className="p-2 text-right font-mono" style={{ color: c.contribution == null ? COLORS.amber : c.contribution >= 0 ? COLORS.emerald : COLORS.coral }}>{c.contribution ?? '◇ 0 (tidak tersedia)'}</td>
                            <td className="p-2 text-[var(--wt-muted)]">{c.basis}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-3">INSUFFICIENT DATA — rata-rata perubahan sektor {effectiveSector} tidak tersedia pada snapshot.</div>
              )}
              <InsightPanel insight={insights.expectation} title="Expectation Decomposition" />
            </div>
          )}

          {tab === 'bottleneck' && (
            <div className="space-y-3">
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.bottleneck.note} Peta di bawah memakai bobot dependensi struktural hipotesis per sektor — centrality hanya ditampilkan karena graf cukup padat, dan hanya bermakna relatif di dalam graf asumsi ini.</div>
              <BottleneckGraphSvg data={bottleneck} />
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Node</th><th className="text-right p-2">Dependency Weight</th><th className="text-right p-2">Centrality (relatif graf)</th></tr></thead>
                  <tbody>
                    {bottleneck.nodes.map((n) => (
                      <tr key={n.id} className="border-b border-[var(--wt-border)]"><td className="p-2 text-[var(--wt-text)]">{n.label}</td><td className="p-2 text-right font-mono">{n.dependencyWeight}</td><td className="p-2 text-right font-mono">{n.centrality ?? 'INSUFFICIENT DATA'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <InsightPanel insight={insights.bottleneck} title="Economic Bottleneck Dependency" />
            </div>
          )}

          {tab === 'narrative' && (
            <div className="space-y-3">
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.narrative.note} Tracker di bawah dibangun dari berita RSS terklaster per tema — volume penyebutan bukan bukti perbaikan fundamental.</div>
              <FinancialLineChart
                title="Narrative Diffusion — Penyebutan per Hari per Tema"
                subtitle="30 hari terakhir dari item berjanggalan tersedia; klik tidak diperlukan — tabel di bawah adalah sumber angkanya."
                labels={diffusionOption.dates.map((d) => d.slice(5))}
                series={diffusionOption.series}
                height={260}
                loading={loadingExt}
                emptyMessage="INSUFFICIENT DATA — tidak ada item berita berjanggalan untuk diklaster."
              />
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Tema Narasi</th><th className="text-right p-2">Mentions</th><th className="text-left p-2">First Appearance</th><th className="text-right p-2">Persistensi</th><th className="text-right p-2">Sumber Unik</th><th className="text-left p-2">Sektor Disebut</th><th className="text-left p-2">Eksposur Issuer (Δ harga snapshot)</th></tr></thead>
                  <tbody>
                    {narrative.themes.map((t) => (
                      <tr key={t.id} className="border-b border-[var(--wt-border)]">
                        <td className="p-2 text-[var(--wt-text)]">{t.label}</td>
                        <td className="p-2 text-right font-mono">{t.mentions}</td>
                        <td className="p-2 font-mono text-[10px]">{t.firstSeen ?? 'INSUFFICIENT DATA'}</td>
                        <td className="p-2 text-right font-mono">{t.persistenceDays != null ? `${t.persistenceDays} hari` : '—'}</td>
                        <td className="p-2 text-right font-mono">{t.sourceDiversity}</td>
                        <td className="p-2 text-[var(--wt-muted)]">{t.sectors.join(', ') || '—'}</td>
                        <td className="p-2 text-[var(--wt-muted)]">{t.exposedIssuers.map((e) => `${e.symbol} ${e.changePct != null ? `${e.changePct >= 0 ? '+' : ''}${e.changePct.toFixed(1)}%` : '(tidak di snapshot)'}`).join(' · ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[10px] text-[var(--wt-warning)] flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{narrative.note} Respons harga adalah snapshot sesi berjalan per emiten terkait — korelasi waktu, bukan bukti sebab-akibat narasi.</div>
              <InsightPanel insight={insights.narrative} title="Narrative Diffusion" />
            </div>
          )}
        </div>
      </Panel>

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
              <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {data.provenance.source} · Metode: {data.provenance.method} · Periode: {data.provenance.period}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
