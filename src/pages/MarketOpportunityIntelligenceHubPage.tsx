import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, Compass, Download, GitBranch, Maximize2, Minimize2, Network, Radar, Search, TrendingUp, X } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import {
  buildCompetitionBubble,
  buildEvidenceNetwork,
  buildExpectationQuadrant,
  buildLifecycleRiver,
  buildMarketOpportunityHub,
  buildOpportunityNarrative,
  buildSankeyFlows,
  type MarketOpportunity,
  type LifecycleStage,
} from '../lib/marketOpportunityHub.ts';
import { Panel, KpiMetric, StatusTextBadge, EChartBox } from '../components/ui/TerminalPrimitives.tsx';
import type { EChartsCoreOption } from '../lib/echartsLoader.ts';
import { FinancialBarChart, FinancialDonutChart } from '../components/charts/index.ts';

type TabId = 'genealogy' | 'transmission' | 'expectation' | 'competition' | 'lifecycle';
const TABS: Array<{ id: TabId; label: string; icon: React.ElementType }> = [
  { id: 'genealogy', label: 'Opportunity Genealogy', icon: GitBranch },
  { id: 'transmission', label: 'Economic Transmission', icon: Radar },
  { id: 'expectation', label: 'Expectation Gap', icon: Compass },
  { id: 'competition', label: 'Opportunity Competition', icon: TrendingUp },
  { id: 'lifecycle', label: 'Opportunity Lifecycle', icon: Clock3 },
];

function stageTone(s: LifecycleStage) {
  if (s === 'CONFIRMED') return 'positive';
  if (s === 'CROWDED' || s === 'DEVELOPING' || s === 'EMERGING') return 'warning';
  if (s === 'INVALIDATED') return 'negative';
  return 'neutral';
}
function stageLabel(s: LifecycleStage) {
  const m: Record<LifecycleStage, string> = { EMERGING: 'Emerging', DEVELOPING: 'Developing', CONFIRMED: 'Confirmed', CROWDED: 'Crowded', MATURE: 'Mature', INVALIDATED: 'Invalidated' };
  return m[s];
}

function Provenance({ source, period, confidence, note }: { source: string; period: string; confidence: string; note?: string }) {
  return (
    <div className="mt-2 text-[10px] text-[var(--wt-muted)] border-t border-[var(--wt-border)] pt-2 flex flex-wrap gap-x-3 gap-y-1">
      <span><span className="text-[var(--wt-text-muted)]">Source:</span> {source}</span>
      <span><span className="text-[var(--wt-text-muted)]">Period:</span> {period}</span>
      <span><span className="text-[var(--wt-text-muted)]">Confidence:</span> {confidence}</span>
      {note && <span className="text-[var(--wt-warning)]">{note}</span>}
    </div>
  );
}

function GenealogyGraph({ opp }: { opp: MarketOpportunity }) {
  const nodes = opp.genealogy.nodes;
  const w = 860; const h = 220;
  const cols = nodes.length;
  const pos = new Map(nodes.map((n, i) => [n.id, { x: 70 + i * ((w - 140) / Math.max(1, cols - 1)), y: h / 2 }]));
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="min-w-[720px] w-full h-[220px]">
        <defs>
          <marker id="og-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L6,3 z" fill="var(--wt-gold-500)" /></marker>
        </defs>
        {opp.genealogy.edges.map((e, i) => {
          const a = pos.get(e.from); const b = pos.get(e.to); if (!a || !b) return null;
          return <g key={i}><line x1={a.x + 52} y1={a.y} x2={b.x - 52} y2={b.y} stroke={e.evidenceBased ? 'var(--wt-gold-500)' : 'var(--wt-border-strong)'} strokeWidth={e.evidenceBased ? 2 : 1.5} strokeDasharray={e.evidenceBased ? undefined : '5 4'} markerEnd="url(#og-arrow)" /><text x={(a.x+b.x)/2} y={a.y - 10} textAnchor="middle" fontSize="9" fill="var(--wt-muted)">{e.relation}</text></g>;
        })}
        {nodes.map((n) => {
          const p = pos.get(n.id)!;
          const color = n.confidence === 'INSUFFICIENT_DATA' ? 'var(--wt-muted)' : n.kind === 'OPPORTUNITY' ? 'var(--wt-gold-500)' : 'var(--wt-blue-text)';
          return <g key={n.id}><rect x={p.x - 52} y={p.y - 28} rx={10} ry={10} width={104} height={56} fill="var(--wt-surface)" stroke={color} strokeWidth={1.5} /><text x={p.x} y={p.y - 6} textAnchor="middle" fontSize="9" fill="var(--wt-muted)">{n.kind}</text><text x={p.x} y={p.y + 10} textAnchor="middle" fontSize="10" fill="var(--wt-text)" fontWeight="600">{n.label.length > 14 ? n.label.slice(0, 14) + '…' : n.label}</text></g>;
        })}
      </svg>
    </div>
  );
}

function NarrativePanel({ opp, narrative, onDrill }: { opp: MarketOpportunity; narrative: ReturnType<typeof buildOpportunityNarrative>; onDrill?: (symbol: string) => void }) {
  const rows: Array<[string, string]> = [
    ['Opportunity Thesis', narrative.thesis],
    ['Originating Catalyst', narrative.originatingCatalyst],
    ['Transmission Mechanism', narrative.transmissionMechanism],
    ['Fundamental Beneficiary', narrative.fundamentalBeneficiary],
    ['Market Expectation Gap', narrative.expectationGap],
    ['Competition', narrative.competition],
    ['Lifecycle Status', narrative.lifecycleStatus],
    ['Invalidation Trigger', narrative.invalidationTrigger],
  ];
  return (
    <div className="rounded-xl border border-[var(--wt-gold-border)] bg-[var(--wt-surface)] p-3">
      <div className="text-xs font-semibold text-[var(--wt-text)] mb-2 flex items-center gap-2">
        <Network className="w-4 h-4 text-[var(--wt-gold-text)]" /> Analytical Narrative — {opp.symbol}
        {onDrill && (
          <button type="button" onClick={() => onDrill(opp.symbol)} className="ml-auto px-2 py-1 rounded-md border border-[var(--wt-gold-border)] text-[10px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)]">
            Buka Equity Research {opp.symbol}
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5">
        {rows.map(([kLabel, v]) => (
          <div key={kLabel} className="text-[11px]"><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{kLabel}: </span><span className="text-[var(--wt-text)]">{v}</span></div>
        ))}
      </div>
    </div>
  );
}

const LEVEL_COLORS: Record<string, string> = {
  'Macro Catalyst': '#A78BFA',
  'Economic Variable': '#477BFF',
  Industry: '#25D9F8',
  'IDX-IC Sector': '#25D9F8',
  'Listed Issuer': '#21D6A3',
  'Investment Opportunity': '#FFBD59',
};

function SankeyPanel({ data, onSelectSymbol }: { data: ReturnType<typeof buildSankeyFlows>; onSelectSymbol: (symbol: string) => void }) {
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: (p: any) => {
        if (p.dataType === 'node') {
          const n = p.data?.raw;
          return `<b>${p.name}</b><br/>Level: ${n?.level ?? '-'}<br/>Market cap: ${n?.marketCap != null ? `Rp${n.marketCap.toLocaleString('id-ID')}` : 'INSUFFICIENT DATA'}<br/>Confidence node: ${n?.confidence ?? '-'}`;
        }
        const l = p.data?.raw;
        return `<b>${p.data?.source} → ${p.data?.target}</b><br/>Flow (score): ${p.value}<br/>Evidence-based: ${l?.evidenceBased ? 'YA' : 'TIDAK (proxy)' }<br/>${l?.detail ?? ''}`;
      },
    },
    series: [{
      type: 'sankey',
      left: 8, right: 150, top: 16, bottom: 16,
      nodeWidth: 14, nodeGap: 12,
      layoutIterations: 24,
      emphasis: { focus: 'adjacency' },
      label: { color: '#E6EDF7', fontSize: 10, fontFamily: 'JetBrains Mono' },
      itemStyle: { borderWidth: 0 },
      lineStyle: { color: 'source', curveness: 0.5, opacity: 0.4 },
      data: data.nodes.map((n) => ({ name: n.name, itemStyle: { color: LEVEL_COLORS[n.level] ?? '#477BFF', opacity: n.confidence === 'INSUFFICIENT_DATA' ? 0.35 : 0.95 }, raw: n })),
      links: data.links.map((l) => ({
        source: l.source, target: l.target, value: l.value,
        lineStyle: { opacity: l.evidenceBased ? 0.5 : 0.16 },
        emphasis: { lineStyle: { opacity: 0.85 } },
        raw: l,
      })),
    }],
  } as unknown as EChartsCoreOption;
  return (
    <div className="rounded-xl border border-[var(--wt-border)] p-3" style={{ background: '#0B1322' }}>
      <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Opportunity Genealogy — Sankey (Macro Catalyst → Economic Variable → Industry → IDX-IC Sector → Issuer → Opportunity)</div>
      <div className="text-[10px] text-[var(--wt-muted)] mb-2">
        Lebar flow = opportunity score deterministik (hulu = agregasi score yang melintas). Klik node issuer untuk memilih peluang; tombol Equity Research ada di panel detail. {data.provenance}
      </div>
      <EChartBox
        option={option}
        height={340}
        empty={data.nodes.length === 0}
        emptyMessage="INSUFFICIENT DATA — tidak ada peluang pada filter ini."
        exportFilename="opportunity-sankey"
        allowSvgExport
        onChartClick={(p: any) => {
          if (p?.dataType !== 'node') return;
          const name = String(p?.name ?? '');
          const symbol = data.nodes.find((n) => n.name === name && n.level === 'Listed Issuer')?.rawLabel;
          if (symbol) onSelectSymbol(symbol);
        }}
      />
      {data.missingLinks.length > 0 && (
        <div className="mt-2 text-[10px] text-[var(--wt-muted)]">
          <span className="font-mono uppercase">Missing / proxy links ({data.missingLinks.length}):</span>{' '}
          {data.missingLinks.slice(0, 6).map((m, i) => `${m.opportunityId} ${m.from} → ${m.to} (${m.relation})`).join(' · ')}
        </div>
      )}
    </div>
  );
}

function EvidenceNetworkSvg({ network, onNodeClick }: { network: ReturnType<typeof buildEvidenceNetwork>; onNodeClick: (node: ReturnType<typeof buildEvidenceNetwork>['nodes'][number]) => void }) {
  const W = 920; const H = 380;
  const typeOrder = ['CATALYST', 'ECONOMIC_DRIVER', 'SECTOR', 'ISSUER', 'METRIC', 'SUPPORTING', 'CONTRADICTING'] as const;
  const byType = new Map<string, typeof network.nodes>();
  for (const n of network.nodes) byType.set(n.type, [...(byType.get(n.type) ?? []), n]);
  const pos = new Map<string, { x: number; y: number }>();
  typeOrder.forEach((t, ci) => {
    const arr = byType.get(t) ?? [];
    arr.forEach((n, i) => {
      pos.set(n.id, { x: 80 + ci * ((W - 160) / (typeOrder.length - 1)), y: ((i + 1) * H) / (arr.length + 1) });
    });
  });
  const fill = (t: string) => t === 'CATALYST' ? '#A78BFA' : t === 'ECONOMIC_DRIVER' ? '#477BFF' : t === 'SECTOR' ? '#25D9F8' : t === 'ISSUER' ? '#21D6A3' : t === 'METRIC' ? '#FFBD59' : t === 'SUPPORTING' ? '#21D6A3' : '#FF647C';
  const stroke = (e: ReturnType<typeof buildEvidenceNetwork>['edges'][number]) =>
    e.type === 'CONTRADICTS' ? '#FF647C' : e.type === 'SUPPORTS' ? '#21D6A3' : e.type === 'DEPENDENCY' ? '#25D9F8' : e.type === 'EXPOSURE' ? '#477BFF' : '#8FA3BF';
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-[var(--wt-border)]" style={{ background: '#0B1322' }} role="img" aria-label="Opportunity evidence network">
        {network.edges.map((e, i) => {
          const a = pos.get(e.source); const b = pos.get(e.target);
          if (!a || !b) return null;
          return (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={stroke(e)} strokeWidth={e.type === 'CONTRADICTS' ? 2 : 1.4}
              strokeDasharray={e.type === 'CORRELATION' || !e.evidenceBased ? '5 4' : undefined} opacity={0.85}>
              <title>{`${e.type}: ${e.relation} (${e.evidenceBased ? 'evidence-based' : 'proxy/korelasi — bukan kausalitas'})`}</title>
            </line>
          );
        })}
        {network.nodes.map((n) => {
          const p = pos.get(n.id)!;
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => onNodeClick(n)}>
              <circle r={n.type === 'ISSUER' ? 18 : 13} fill={fill(n.type)} fillOpacity={0.9} stroke="#E6EDF7" strokeWidth={1} />
              <text textAnchor="middle" dy={3} fontSize={8} fill="#080D18" fontWeight={700}>{n.type.slice(0, 2)}</text>
              <text textAnchor="middle" dy={n.type === 'ISSUER' ? 32 : 25} fontSize={9} fill="#E6EDF7">{n.label.length > 26 ? `${n.label.slice(0, 26)}…` : n.label}</text>
              <title>{`${n.type}: ${n.label}`}</title>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-3 mt-1 text-[10px] font-mono text-[var(--wt-muted)]">
        <span style={{ color: '#25D9F8' }}>— dependency (evidence-based)</span>
        <span>┄ correlation/proxy (bukan kausalitas)</span>
        <span style={{ color: '#21D6A3' }}>— supports</span>
        <span style={{ color: '#FF647C' }}>— contradicts</span>
        <span>klik node untuk evidence inspector</span>
      </div>
    </div>
  );
}

function ExpectationQuadrantChart({ points, selectedId, onSelect }: { points: ReturnType<typeof buildExpectationQuadrant>['points']; selectedId: string | null; onSelect: (id: string) => void }) {
  const scored = points.filter((p) => p.expectationProxyPct != null && p.fundamentalScore != null);
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: (p: any) => {
        const raw = p?.data?.raw;
        if (!raw) return '';
        return `<b>${raw.symbol}</b> · ${raw.sector}<br/>Expectation proxy: ${raw.expectationProxyPct}%<br/>Fundamental score: ${raw.fundamentalScore}<br/>Kuadran: ${raw.quadrant.replace(/_/g, ' ')}`;
      },
    },
    xAxis: { type: 'value', name: 'Market expectation proxy (% premium vs median sektor)', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
    yAxis: { type: 'value', name: 'Fundamental performance (relatif sektor)', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
    series: [{
      type: 'scatter',
      symbolSize: 15,
      emphasis: { focus: 'self' },
      markLine: { silent: true, symbol: 'none', lineStyle: { color: '#FFBD59', width: 1.4 }, label: { show: false }, data: [{ xAxis: 0 }, { yAxis: 0 }] },
      markArea: {
        silent: true,
        label: { color: '#8FA3BF', fontSize: 9 },
        data: [
          [{ name: 'Positive surprise potential', coord: [-220, 0], itemStyle: { color: 'rgba(33,214,163,0.08)' } }, { coord: [0, 55] }],
          [{ name: 'Expectations elevated', coord: [0, 0], itemStyle: { color: 'rgba(255,189,89,0.08)' } }, { coord: [320, 55] }],
          [{ name: 'Fundamental deterioration', coord: [-220, -55], itemStyle: { color: 'rgba(255,100,124,0.08)' } }, { coord: [0, 0] }],
          [{ name: 'Expectation risk', coord: [0, -55], itemStyle: { color: 'rgba(167,139,250,0.10)' } }, { coord: [320, 0] }],
        ],
      },
      data: scored.map((p) => ({
        name: p.symbol,
        value: [p.expectationProxyPct, p.fundamentalScore],
        itemStyle: { color: p.id === selectedId ? '#FFBD59' : '#25D9F8', opacity: 0.9, borderColor: '#E6EDF7', borderWidth: p.isOutlier ? 1.6 : 0.5 },
        label: { show: p.isOutlier || p.id === selectedId, formatter: p.symbol, position: 'top', color: '#E6EDF7', fontSize: 9, fontWeight: p.isOutlier ? 700 : 400 },
        raw: p,
      })),
    }],
  } as unknown as EChartsCoreOption;
  return (
    <EChartBox
      option={option}
      height={340}
      empty={scored.length === 0}
      emptyMessage="INSUFFICIENT DATA — proksi ekspektasi/fundamental tidak terukur untuk peluang terpilih."
      exportFilename="expectation-quadrant"
      allowSvgExport
      onChartClick={(p: any) => { const id = p?.data?.raw?.id; if (id) onSelect(id); }}
    />
  );
}

function CompetitionBubbleChart({ points, selectedId, onSelect }: { points: ReturnType<typeof buildCompetitionBubble>; selectedId: string | null; onSelect: (id: string) => void }) {
  const colorByStage: Record<string, string> = { EMERGING: '#25D9F8', DEVELOPING: '#477BFF', CONFIRMED: '#21D6A3', CROWDED: '#FFBD59', MATURE: '#A78BFA', INVALIDATED: '#FF647C' };
  const caps = points.map((p) => p.marketCap).filter((x): x is number => x != null && x > 0);
  const minLog = caps.length ? Math.min(...caps.map((c) => Math.log10(c))) : 0;
  const maxLog = caps.length ? Math.max(...caps.map((c) => Math.log10(c))) : 1;
  const toSize = (mc: number | null) => (mc == null || maxLog === minLog ? 16 : 10 + ((Math.log10(mc) - minLog) / (maxLog - minLog)) * 42);
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: (p: any) => {
        const raw = p?.data?.raw;
        if (!raw) return '';
        return `<b>${raw.symbol}</b> · ${raw.sector}<br/>Lifecycle: ${raw.lifecycle}<br/>Capital efficiency: ${raw.capitalEfficiency} (persentil ${raw.percentileCapitalEfficiency ?? '—'})<br/>Liquidity: ${raw.liquidity} (persentil ${raw.percentileLiquidity ?? '—'})`;
      },
    },
    xAxis: { type: 'value', min: 0, max: 100, name: 'Capital Efficiency Score', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
    yAxis: { type: 'value', min: 0, max: 100, name: 'Liquidity Score', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
    series: [{
      type: 'scatter',
      symbolSize: (val: any) => val[2],
      itemStyle: { opacity: 0.85, borderColor: '#E6EDF7', borderWidth: 0.6 },
      emphasis: { focus: 'self' },
      label: { show: true, formatter: (p: any) => p.data?.name ?? '', position: 'top', color: '#E6EDF7', fontSize: 9 },
      data: points.map((p) => ({
        name: p.symbol,
        value: [p.capitalEfficiency, p.liquidity, toSize(p.marketCap)],
        itemStyle: { color: colorByStage[p.lifecycle] ?? '#477BFF', opacity: !selectedId || p.id === selectedId ? 0.9 : 0.35 },
        raw: p,
      })),
    }],
  } as unknown as EChartsCoreOption;
  return (
    <EChartBox
      option={option}
      height={320}
      empty={points.length === 0}
      emptyMessage="INSUFFICIENT DATA — tidak ada peluang pada filter ini."
      exportFilename="opportunity-competition-bubble"
      allowSvgExport
      onChartClick={(p: any) => { const id = p?.data?.raw?.id; if (id) onSelect(id); }}
    />
  );
}

function LifecycleRiver({ river }: { river: ReturnType<typeof buildLifecycleRiver> }) {
  const colors: Record<string, string> = { EMERGING: '#25D9F8', DEVELOPING: '#477BFF', CONFIRMED: '#21D6A3', CROWDED: '#FFBD59', MATURE: '#A78BFA', INVALIDATED: '#FF647C' };
  const maxCount = Math.max(1, ...river.counts.map((c) => c.count));
  return (
    <div className="rounded-xl border border-[var(--wt-border)] p-3" style={{ background: '#0B1322' }}>
      <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Lifecycle River — EMERGING → DEVELOPING → CONFIRMED → CROWDED → MATURE → INVALIDATED</div>
      <div className="text-[10px] text-[var(--wt-muted)] mb-3">Lebar blok = jumlah peluang aktif per tahap pada snapshot berjalan. {river.durationNote}</div>
      <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
        {river.stages.map((stage, i) => {
          const c = river.counts.find((x) => x.stage === stage)?.count ?? 0;
          const h = 34 + (c / maxCount) * 74;
          return (
            <React.Fragment key={stage}>
              <div className="flex flex-col items-center justify-end min-w-[92px] flex-1">
                <div className="font-mono text-lg font-bold" style={{ color: colors[stage] }}>{c}</div>
                <div className="w-full rounded-t-md border" style={{ height: h, background: `${colors[stage]}26`, borderColor: colors[stage] }}>
                  <div className="text-[9px] font-mono text-center pt-1.5 px-1" style={{ color: colors[stage] }}>{stage}</div>
                </div>
              </div>
              {i < river.stages.length - 1 && <div className="self-center text-[var(--wt-muted)] text-xs shrink-0">→</div>}
            </React.Fragment>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5 mt-2">
        {river.transitions.length === 0
          ? <span className="text-[10px] text-[var(--wt-muted)]">Transisi historis: INSUFFICIENT DATA (histori engine hanya berisi titik deteksi pada snapshot yang sama).</span>
          : river.transitions.map((t, i) => <StatusTextBadge key={i} label={`${t.from} → ${t.to} · ${t.count}`} tone="info" />)}
      </div>
    </div>
  );
}

export function MarketOpportunityIntelligenceHubPage() {
  const { stocks, overview } = useTerminal();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabId>('genealogy');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [tickerQuery, setTickerQuery] = useState('');
  const [dateRange, setDateRange] = useState<string>('ALL');
  const [fullscreen, setFullscreen] = useState(false);
  const [inspector, setInspector] = useState<{ title: string; kind: string; lines: Array<[string, string]> } | null>(null);
  const [macroBundle, setMacroBundle] = useState<any | null>(null);

  useEffect(() => {
    let alive = true;
    fetchJson<any>('/api/market/global-macro')
      .then((res) => { if (alive) setMacroBundle(res); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const hub = useMemo(() => buildMarketOpportunityHub({ stocks, overview, macroBundle, limit: 10 }), [stocks, overview, macroBundle]);
  const stockBySymbol = useMemo(() => new Map(stocks.map((s) => [s.symbol, s])), [stocks]);
  const sectorOptions = useMemo(() => [...new Set(hub.opportunities.map((o) => o.sectorName))].sort(), [hub.opportunities]);
  const filteredOpportunities = useMemo(() => {
    const q = tickerQuery.trim().toUpperCase();
    return hub.opportunities.filter((o) =>
      (sectorFilter === 'ALL' || o.sectorName === sectorFilter) &&
      (!q || o.symbol.toUpperCase().includes(q) || o.name.toUpperCase().includes(q))
    );
  }, [hub.opportunities, sectorFilter, tickerQuery]);
  const selected = filteredOpportunities.find((o) => o.id === selectedId) ?? filteredOpportunities[0] ?? hub.opportunities.find((o) => o.id === selectedId) ?? hub.opportunities[0] ?? null;

  const sankey = useMemo(
    () => buildSankeyFlows({ opportunities: filteredOpportunities, stockBySymbol: stockBySymbol as any, catalystLabel: hub.macroSignals[0]?.label }),
    [filteredOpportunities, stockBySymbol, hub.macroSignals]
  );
  const expectationQuadrant = useMemo(
    () => buildExpectationQuadrant({ opportunities: filteredOpportunities, stocks }),
    [filteredOpportunities, stocks]
  );
  const competitionBubble = useMemo(
    () => buildCompetitionBubble(filteredOpportunities, stockBySymbol as any),
    [filteredOpportunities, stockBySymbol]
  );
  const lifecycleRiver = useMemo(() => buildLifecycleRiver(filteredOpportunities), [filteredOpportunities]);
  const evidenceNetwork = useMemo(() => (selected ? buildEvidenceNetwork(selected) : null), [selected]);
  const narrative = useMemo(() => {
    if (!selected) return null;
    const sorted = [...filteredOpportunities].sort((a, b) => b.score - a.score);
    return buildOpportunityNarrative(selected, sorted.findIndex((o) => o.id === selected.id) + 1 || 1, filteredOpportunities.length || 1);
  }, [selected, filteredOpportunities]);
  const evidenceCutoff = useMemo(() => {
    if (dateRange === 'ALL') return null;
    const days = Number(dateRange);
    return Number.isFinite(days) ? Date.now() - days * 86_400_000 : null;
  }, [dateRange]);

  const lifecycleDonut = useMemo(() => {
    const s = hub.summary;
    return [
      { name: 'Emerging', value: s.emerging, color: '#60A5FA' },
      { name: 'Developing', value: s.developing, color: '#F59E0B' },
      { name: 'Confirmed', value: s.confirmed, color: '#22C55E' },
      { name: 'Crowded', value: s.crowded, color: '#FB923C' },
      { name: 'Mature', value: s.mature, color: '#94A3B8' },
      { name: 'Invalidated', value: s.invalidated, color: '#EF4444' },
    ].filter((x) => x.value > 0);
  }, [hub.summary]);

  return (
    <div className={fullscreen ? 'fixed inset-0 z-50 overflow-y-auto p-4 space-y-4' : 'space-y-4'} style={fullscreen ? { background: '#080D18' } : undefined}>
      <Panel title="Market Opportunity Intelligence Hub" subtitle="Integrated Economic Opportunity Analysis Workspace — satu peluang, satu rantai bukti, satu status lifecycle." actions={(
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-[var(--wt-muted)] hidden md:inline">Updated {new Date(hub.generatedAt).toLocaleString('id-ID')}</span>
          <button type="button" onClick={() => {
            const blob = new Blob([JSON.stringify(hub, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'opportunity-hub.json'; a.click(); URL.revokeObjectURL(url);
          }} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)]">
            <Download className="w-3 h-3" /> Export
          </button>
          <button type="button" onClick={() => setFullscreen((v) => !v)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)]">
            {fullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />} {fullscreen ? 'Exit' : 'Fullscreen'}
          </button>
        </div>
      )}>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
            <KpiMetric label="Total Peluang" value={String(hub.summary.totalIdentified)} subValue="Teridentifikasi (data nyata)" />
            <KpiMetric label="Emerging" value={String(hub.summary.emerging)} subValue="Indikasi awal" />
            <KpiMetric label="Confirmed" value={String(hub.summary.confirmed)} subValue="Bukti mendukung" tone={hub.summary.confirmed > 0 ? 'positive' : 'neutral'} />
            <KpiMetric label="Crowded" value={String(hub.summary.crowded)} subValue="Ekspektasi padat" tone={hub.summary.crowded > 0 ? 'warning' : 'neutral'} />
            <KpiMetric label="Invalidated" value={String(hub.summary.invalidated)} subValue="Tesis melemah" tone={hub.summary.invalidated > 0 ? 'negative' : 'neutral'} />
            <KpiMetric label="Data Confidence" value={hub.summary.dataConfidenceLabel.split('(')[0].trim()} subValue="Proxy transparan" tone={hub.summary.dataConfidenceLabel.startsWith('MEDIUM') ? 'warning' : 'negative'} />
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Sektor
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[170px]" value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
                <option value="ALL">Semua Sektor</option>
                {sectorOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Cari ticker / nama
              <span className="relative block mt-0.5">
                <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-[var(--wt-muted)]" />
                <input className="wt-input !py-1.5 !pl-7 !pr-2 !text-[11px] font-mono min-w-[180px]" value={tickerQuery} onChange={(e) => setTickerQuery(e.target.value)} placeholder="mis. BBCA" />
              </span>
            </label>
            <label className="text-[10px] font-mono text-[var(--wt-muted)]">Rentang tanggal evidence
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
                <option value="ALL">Semua</option><option value="7">7 hari</option><option value="30">30 hari</option><option value="90">90 hari</option>
              </select>
            </label>
            <span className="text-[10px] text-[var(--wt-muted)] pb-1">
              {filteredOpportunities.length}/{hub.opportunities.length} peluang tampil
              {evidenceCutoff != null && ' · filter tanggal menyaring item evidence berdasarkan observedAt snapshot'}
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_0.8fr_0.8fr] gap-3">
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
              <div className="flex items-center gap-2 mb-2"><Compass className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Opportunity Intelligence Brief</div></div>
              <p className="text-[12px] leading-relaxed text-[var(--wt-muted)]">{hub.economicBrief}</p>
              <Provenance source={hub.provenance.source} period={hub.provenance.period} confidence={hub.summary.dataConfidenceLabel} note={hub.provenance.methodology} />
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Lifecycle Distribution</div>
              {lifecycleDonut.length > 0 ? <FinancialDonutChart slices={lifecycleDonut} height={190} innerRadius="48%" outerRadius="72%" /> : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA</div>}
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Macro / Catalyst Signals</div>
              <div className="space-y-2">
                {hub.macroSignals.map((m) => (
                  <div key={m.label} className="flex items-start justify-between gap-2 text-[11px]">
                    <div><div className="text-[var(--wt-text)]">{m.label}</div><div className="text-[10px] text-[var(--wt-muted)]">{m.note}</div></div>
                    <div className={`font-mono font-semibold ${m.value.includes('INSUFFICIENT') ? 'text-[var(--wt-muted)]' : 'text-[var(--wt-gold-text)]'}`}>{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4">
        <Panel title="Opportunity Records" subtitle="ID konsisten di semua tab">
          <div className="p-2 space-y-1 max-h-[520px] overflow-auto">
            {filteredOpportunities.map((o) => (
              <button key={o.id} type="button" onClick={() => setSelectedId(o.id)} className={`w-full text-left p-2.5 rounded-lg border transition-colors ${selected?.id === o.id ? 'border-[var(--wt-gold-border)] bg-[var(--wt-elevated)]' : 'border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)]'}`}>
                <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-semibold text-[var(--wt-text)]">{o.symbol}</span><StatusTextBadge label={stageLabel(o.lifecycle.status)} tone={stageTone(o.lifecycle.status) as any} /></div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-0.5">{o.sectorName} · Score {o.score}</div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1 line-clamp-2">{o.thesis}</div>
              </button>
            ))}
            {filteredOpportunities.length === 0 && <div className="p-3 text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA: tidak ada peluang yang cocok dengan filter.</div>}
          </div>
        </Panel>

        <Panel title={selected ? `${selected.symbol} — ${selected.name}` : 'Opportunity Detail'} subtitle={selected ? `ID: ${selected.id} · ${selected.sectorName} · Confidence ${selected.confidence}` : 'Pilih peluang'}>
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {TABS.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
                <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'}`}>
                  <Icon className="w-3.5 h-3.5" />{t.label}
                </button>
              ); })}
            </div>

            {selected && narrative && <NarrativePanel opp={selected} narrative={narrative} onDrill={(sym) => navigate(`/equity-research?symbol=${encodeURIComponent(sym)}`)} />}

            {!selected && <div className="text-sm text-[var(--wt-muted)]">INSUFFICIENT DATA.</div>}

            {selected && tab === 'genealogy' && (
              <div className="space-y-3">
                <SankeyPanel
                  data={sankey}
                  onSelectSymbol={(sym) => {
                    const opp = filteredOpportunities.find((o) => o.symbol === sym);
                    if (opp) setSelectedId(opp.id);
                  }}
                />
                {evidenceNetwork && (
                  <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Opportunity Evidence Network — {selected.symbol}</div>
                    <div className="text-[10px] text-[var(--wt-muted)] mb-2">Garis solid = dependency/support berbasis bukti · garis putus = korelasi/proxy (bukan kausalitas) · merah = kontradiksi. Klik node untuk evidence inspector.</div>
                    <EvidenceNetworkSvg
                      network={evidenceNetwork}
                      onNodeClick={(node) => setInspector({ title: node.label, kind: node.type, lines: [['Tipe node', node.type], ['Detail & bukti', node.detail]] })}
                    />
                  </div>
                )}
                <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Causal Genealogy Graph (evidence-labeled)</div>
                  <GenealogyGraph opp={selected} />
                  <div className="mt-2 text-[10px] text-[var(--wt-muted)]">Garis solid = bukti data tersedia. Garis putus-putus = hipotesis/proxy (butuh data tambahan).</div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {selected.genealogy.nodes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-[var(--wt-border)] p-2.5">
                      <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-mono text-[var(--wt-gold-text)]">{n.kind}</span><span className="text-[10px] text-[var(--wt-muted)]">{n.confidence}</span></div>
                      <div className="text-[11px] font-medium text-[var(--wt-text)] mt-1">{n.label}</div>
                      <div className="text-[10px] text-[var(--wt-muted)] mt-1">{n.detail}</div>
                      <div className="text-[10px] text-[var(--wt-muted)] mt-1">Evidence: {n.evidence}</div>
                    </div>
                  ))}
                </div>
                <Provenance source="Stocks + overview + deterministic engine" period="Latest snapshot" confidence={selected.confidence} />
              </div>
            )}

            {selected && tab === 'transmission' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <KpiMetric label="Direction" value={selected.transmission.direction} subValue="Arah dampak proxy" tone={selected.transmission.direction === 'POSITIVE' ? 'positive' : selected.transmission.direction === 'NEGATIVE' ? 'negative' : 'neutral'} />
                  <KpiMetric label="Magnitude" value={selected.transmission.magnitudeLabel} subValue="Berdasar pergerakan harga" />
                  <KpiMetric label="Sensitivity Score" value={selected.transmission.sensitivityScore == null ? 'INSUFFICIENT DATA' : String(selected.transmission.sensitivityScore)} subValue="Butuh data eksposur emiten" />
                  <KpiMetric label="Confidence" value={selected.transmission.confidence} subValue="Transmisi" />
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Mekanisme Transmisi</div>
                  <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">{selected.transmission.mechanism}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-positive)] mb-2">Beneficiaries (proxy)</div>{selected.transmission.beneficiaries.length ? selected.transmission.beneficiaries.map(b=><div key={b} className="text-[11px] text-[var(--wt-text)]">{b}</div>) : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA / tidak terdeteksi.</div>}</div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-negative)] mb-2">Vulnerable (proxy)</div>{selected.transmission.vulnerable.length ? selected.transmission.vulnerable.map(b=><div key={b} className="text-[11px] text-[var(--wt-text)]">{b}</div>) : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA / tidak terdeteksi.</div>}</div>
                </div>
                <Provenance source="Overview + price/fundamental snapshot" period="Latest" confidence={selected.transmission.confidence} note="Eksposur FX/biaya impor/utang valas per emiten: INSUFFICIENT DATA." />
              </div>
            )}

            {selected && tab === 'expectation' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--wt-border)] p-3" style={{ background: '#0B1322' }}>
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Expectation Gap Quadrant — semua peluang terfilter</div>
                  <div className="text-[10px] text-[var(--wt-muted)] mb-2">{expectationQuadrant.methodology} Klik titik untuk memilih peluang.</div>
                  <ExpectationQuadrantChart points={expectationQuadrant.points} selectedId={selected.id} onSelect={setSelectedId} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <KpiMetric label="Gap Status" value={selected.expectationGap.gapLabel.replace(/_/g,' ')} subValue="Berdasar proxy transparan" tone={selected.expectationGap.gapLabel === 'EMERGING_DIVERGENCE' ? 'warning' : 'neutral'} />
                  <KpiMetric label="Consensus Available" value={selected.expectationGap.consensusAvailable ? 'YES' : 'NO'} subValue="Tidak dibuat sintetis" tone={selected.expectationGap.consensusAvailable ? 'positive' : 'warning'} />
                  <KpiMetric label="Confidence" value={selected.expectationGap.confidence} subValue="Expectation gap" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Market Expectation</div><p className="text-[12px] text-[var(--wt-muted)]">{selected.expectationGap.marketExpectationLabel}</p></div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Fundamental Reality</div><p className="text-[12px] text-[var(--wt-muted)]">{selected.expectationGap.fundamentalRealityLabel}</p></div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Evidence</div>
                  {selected.expectationGap.evidence.map((e) => (<div key={e.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--wt-border)] last:border-b-0 text-[11px]"><span className="text-[var(--wt-muted)]">{e.label}</span><span className="font-mono text-[var(--wt-text)]">{e.value}</span></div>))}
                </div>
                <Provenance source="Price + fundamental snapshot (proxy)" period="Latest" confidence={selected.expectationGap.confidence} note="Price-implied/consensus expectation: INSUFFICIENT DATA (tidak disintesis)." />
              </div>
            )}

            {selected && tab === 'competition' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Opportunity Competition Bubble Matrix — Capital Efficiency × Liquidity</div>
                    <CompetitionBubbleChart points={competitionBubble} selectedId={selected.id} onSelect={setSelectedId} />
                    <div className="text-[10px] text-[var(--wt-muted)] mt-1">Warna = lifecycle stage · ukuran = market cap · klik bubble untuk memilih peluang. Trade-off: efisien tapi tidak likuid berisiko eksekusi; likuid tapi tidak efisien mengorbankan modal.</div>
                  </div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Capital Efficiency / Liquidity Ranking</div>
                    <FinancialBarChart categories={hub.opportunities.slice(0,8).map(o=>o.symbol)} series={[{name:'Capital Efficiency', values: hub.opportunities.slice(0,8).map(o=>o.competition.capitalEfficiencyScore), color:'#D4A24C'},{name:'Liquidity', values: hub.opportunities.slice(0,8).map(o=>o.competition.liquidityScore), color:'#3B82F6'}]} height={280} />
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                  <table className="w-full text-[11px]">
                    <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Opportunity</th><th className="text-right p-2">Score</th><th className="text-right p-2">Return Proxy</th><th className="text-right p-2">Downside Proxy</th><th className="text-right p-2">Capital Eff.</th><th className="text-right p-2">Pct</th><th className="text-right p-2">Liquidity</th><th className="text-right p-2">Pct</th><th className="text-left p-2">Confidence</th></tr></thead>
                    <tbody>{filteredOpportunities.map((o)=>{ const b = competitionBubble.find((x)=>x.id===o.id); return (<tr key={o.id} className={`border-b border-[var(--wt-border)] cursor-pointer ${o.id===selected.id?'bg-[var(--wt-elevated)]':''}`} onClick={()=>setSelectedId(o.id)}><td className="p-2 font-mono text-[var(--wt-text)]">{o.symbol}</td><td className="p-2 text-right font-mono">{o.score}</td><td className="p-2 text-right font-mono">{o.competition.expectedReturnProxyPct==null?'N/A':`${o.competition.expectedReturnProxyPct.toFixed(2)}%`}</td><td className="p-2 text-right font-mono">{o.competition.downsideRiskProxyPct==null?'N/A':`${o.competition.downsideRiskProxyPct.toFixed(2)}%`}</td><td className="p-2 text-right font-mono">{o.competition.capitalEfficiencyScore}</td><td className="p-2 text-right font-mono text-[var(--wt-muted)]">{b?.percentileCapitalEfficiency ?? '—'}</td><td className="p-2 text-right font-mono">{o.competition.liquidityScore}</td><td className="p-2 text-right font-mono text-[var(--wt-muted)]">{b?.percentileLiquidity ?? '—'}</td><td className="p-2 text-[var(--wt-muted)]">{o.competition.confidence}</td></tr>); })}</tbody>
                  </table>
                </div>
                <Provenance source="Deterministic factor scores" period="Latest snapshot" confidence={selected.competition.confidence} note={selected.competition.opportunityCostNote} />
              </div>
            )}

            {selected && tab === 'lifecycle' && (
              <div className="space-y-3">
                <LifecycleRiver river={lifecycleRiver} />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <KpiMetric label="Status" value={stageLabel(selected.lifecycle.status)} subValue="Lifecycle saat ini" tone={stageTone(selected.lifecycle.status) as any} />
                  <KpiMetric label="Catalyst Progress" value={`${selected.lifecycle.catalystProgressPct}%`} subValue="Proxy dari score" />
                  <KpiMetric label="Confidence" value={selected.confidence} subValue="Opportunity record" />
                  <KpiMetric label="Last Updated" value={new Date(selected.lastUpdated).toLocaleDateString('id-ID')} subValue="Snapshot time" />
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Lifecycle Timeline</div>
                  <div className="space-y-2">
                    {selected.lifecycle.history.map((h, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="mt-0.5 w-6 h-6 rounded-full bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] flex items-center justify-center shrink-0"><CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-gold-text)]" /></div>
                        <div className="min-w-0"><div className="text-[11px] font-medium text-[var(--wt-text)]">{stageLabel(h.status)} <span className="text-[var(--wt-muted)] font-normal">· {new Date(h.at).toLocaleString('id-ID')}</span></div><div className="text-[10px] text-[var(--wt-muted)]">{h.reason}</div><div className="text-[10px] text-[var(--wt-muted)]">Evidence: {h.evidence}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Invalidation Conditions / Monitoring</div>
                  <ul className="space-y-1.5">{selected.lifecycle.invalidationConditions.map((c, i) => <li key={i} className="text-[11px] text-[var(--wt-muted)] flex gap-2"><AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0 mt-0.5" />{c}</li>)}</ul>
                </div>
                <Provenance source="Rule-based lifecycle from deterministic scores + governance gate" period="Latest snapshot" confidence={selected.confidence} note="Status berubah berdasarkan aturan/bukti yang terlihat; bukan keputusan AI black-box." />
              </div>
            )}
          </div>
        </Panel>
      </div>

      {inspector && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" aria-label="Tutup evidence inspector" className="absolute inset-0 bg-black/40" onClick={() => setInspector(null)} />
          <div className="relative w-full max-w-[420px] h-full overflow-y-auto bg-[var(--wt-surface)] border-l border-[var(--wt-border)] p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{inspector.kind} · Evidence Inspector</div>
                <div className="text-[13px] font-semibold text-[var(--wt-text)] mt-0.5">{inspector.title}</div>
              </div>
              <button type="button" onClick={() => setInspector(null)} className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-muted)]"><X className="w-4 h-4" /></button>
            </div>
            <div className="mt-3 space-y-2">
              {inspector.lines.map(([kLabel, v]) => (
                <div key={kLabel} className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2">
                  <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">{kLabel}</div>
                  <div className="text-[11px] text-[var(--wt-text)] mt-0.5 break-words">{v}</div>
                </div>
              ))}
              <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {hub.provenance.source} · Periode: {hub.provenance.period} · Metode: {hub.provenance.methodology}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
