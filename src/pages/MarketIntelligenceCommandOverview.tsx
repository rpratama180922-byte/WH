import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Download, Maximize2, Minimize2, RefreshCw } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import type { EChartsCoreOption } from '../lib/echartsLoader.ts';
import { EChartBox, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialLineChart } from '../components/charts/index.ts';
import {
  buildActivityPoints,
  buildBreadthView,
  buildRegimeTimeline,
  buildSectorQuadrant,
  buildVizAnalytics,
  type VizAnalytics,
} from '../lib/marketCommandOverview.ts';

const PALETTE = {
  bg: '#080D18',
  surface: '#111A2B',
  border: '#22304F',
  cyan: '#25D9F8',
  blue: '#477BFF',
  violet: '#A78BFA',
  emerald: '#21D6A3',
  amber: '#FFBD59',
  coral: '#FF647C',
  text: '#E6EDF7',
  muted: '#8FA3BF',
};

const SECTOR_COLORS = [PALETTE.cyan, PALETTE.blue, PALETTE.violet, PALETTE.emerald, PALETTE.amber, PALETTE.coral, '#F472B6', '#FACC15', '#38BDF8', '#A3E635', '#FB923C', '#94A3B8'];

function fmtBig(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v) || v <= 0) return '—';
  if (v >= 1e15) return `${(v / 1e15).toFixed(1)}Q`;
  if (v >= 1e12) return `${(v / 1e12).toFixed(1)}T`;
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  return `${v}`;
}

function fmtPct(v: number | null | undefined): string {
  return v == null ? 'INSUFFICIENT DATA' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null>>) {
  const esc = (v: string | number | null) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function AnalyticsPanel({ a, title }: { a: VizAnalytics; title: string }) {
  return (
    <details open className="mt-3 rounded-lg border px-3 py-2" style={{ borderColor: PALETTE.border, background: 'rgba(8,13,24,0.55)' }}>
      <summary className="text-[11px] font-semibold cursor-pointer" style={{ color: PALETTE.cyan }}>
        Analytical Layer — {title}
      </summary>
      <div className="mt-2 space-y-1.5 text-[11px] leading-relaxed">
        <div><span className="font-mono text-[10px] uppercase" style={{ color: PALETTE.violet }}>Key Insight · </span><span style={{ color: PALETTE.text }}>{a.keyInsight}</span></div>
        <div><span className="font-mono text-[10px] uppercase" style={{ color: PALETTE.muted }}>What Happened · </span><span style={{ color: PALETTE.text }}>{a.whatHappened}</span></div>
        <div><span className="font-mono text-[10px] uppercase" style={{ color: PALETTE.muted }}>Why It Matters · </span><span style={{ color: PALETTE.text }}>{a.whyItMatters}</span></div>
        <div>
          <span className="font-mono text-[10px] uppercase" style={{ color: PALETTE.muted }}>Supporting Evidence · </span>
          <ul className="list-disc ml-4 mt-0.5 space-y-0.5" style={{ color: PALETTE.text }}>
            {a.supportingEvidence.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
        <div><span className="font-mono text-[10px] uppercase" style={{ color: PALETTE.amber }}>Risk / Contradiction · </span><span style={{ color: PALETTE.text }}>{a.riskContradiction}</span></div>
        <div><span className="font-mono text-[10px] uppercase" style={{ color: PALETTE.emerald }}>Investment Implication · </span><span style={{ color: PALETTE.text }}>{a.investmentImplication}</span></div>
        <div className="font-mono text-[9px] break-words" style={{ color: PALETTE.muted }}>Provenance: {a.provenance}</div>
      </div>
    </details>
  );
}

function CardShell({
  title,
  subtitle,
  onCsv,
  children,
}: {
  title: string;
  subtitle: string;
  onCsv?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl p-4 border" style={{ background: PALETTE.surface, borderColor: PALETTE.border }}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <h3 className="text-[13px] font-semibold" style={{ color: PALETTE.text }}>{title}</h3>
          <p className="text-[10px] leading-snug" style={{ color: PALETTE.muted }}>{subtitle}</p>
        </div>
        {onCsv && (
          <button type="button" onClick={onCsv} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] shrink-0" style={{ borderColor: PALETTE.border, color: PALETTE.cyan }}>
            <Download className="w-3 h-3" /> CSV
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export function MarketIntelligenceCommandOverview() {
  const { stocks, overview } = useTerminal();
  const navigate = useNavigate();
  const [rangeDays, setRangeDays] = useState<string>('90');
  const [universe, setUniverse] = useState<string>('250');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [liquidity, setLiquidity] = useState<string>('0');
  const [fullscreen, setFullscreen] = useState(false);
  const [breadthPayload, setBreadthPayload] = useState<any | null>(null);
  const [indexBars, setIndexBars] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchJson<any>(`/api/market/breadth-history?days=${rangeDays}&universe=${universe}`),
      fetchJson<any>(`/api/market/indices/${encodeURIComponent('^JKSE')}/history`),
    ])
      .then(([breadth, index]) => {
        if (!alive) return;
        setBreadthPayload(breadth);
        setIndexBars(Array.isArray(index?.bars) ? index.bars : []);
      })
      .catch((e: any) => { if (alive) setError(e?.message ?? 'Gagal memuat data command overview.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [rangeDays, universe, refreshTick]);

  const ihsg = overview?.indices?.find((i) => i.symbol === '^JKSE') ?? overview?.indices?.[0] ?? null;

  const model = useMemo(() => {
    const n = Number(rangeDays) || 90;
    const breadth = buildBreadthView({ payload: breadthPayload ?? {}, indexBars, rangeDays: n });
    const regime = buildRegimeTimeline(indexBars, n);
    const quadrant = buildSectorQuadrant({
      stocks,
      ihsgChangePct: ihsg?.changePct ?? null,
      sectorSeries: breadthPayload?.sectors ?? [],
      indexBars,
    });
    const activity = buildActivityPoints({ stocks, sectorFilter, minLiquidity: Number(liquidity) || 0 });
    const provenanceText = breadthPayload?.provenance?.method
      ? `${breadthPayload.provenance.source} · ${breadthPayload.provenance.method}`
      : 'Agregasi server market_prices';
    const analytics = buildVizAnalytics({
      breadth, quadrant, regime, activity,
      breadthProvenance: provenanceText,
      ihsgClose: ihsg?.close ?? null,
      ihsgChangePct: ihsg?.changePct ?? null,
      latestDate: breadthPayload?.provenance?.latestDate ?? overview?.freshness?.latestDate ?? null,
      staleDays: breadthPayload?.provenance?.staleDays ?? overview?.freshness?.daysOld ?? null,
    });
    return { breadth, regime, quadrant, activity, analytics };
  }, [breadthPayload, indexBars, stocks, ihsg, rangeDays, sectorFilter, liquidity, overview]);

  const sectors = useMemo(() => [...new Set(stocks.map((s) => s.sectorName ?? 'Lainnya'))].sort(), [stocks]);
  const sectorColor = useMemo(() => {
    const m = new Map<string, string>();
    sectors.forEach((s, i) => m.set(s, SECTOR_COLORS[i % SECTOR_COLORS.length]));
    return m;
  }, [sectors]);

  const quadrantOption = useMemo<EChartsCoreOption>(() => {
    const pts = model.quadrant;
    const maxTv = Math.max(1, ...pts.map((p) => p.tradingValue));
    const toSize = (tv: number) => 12 + Math.sqrt(tv / maxTv) * 46;
    const xs = pts.map((p) => p.relativeStrengthPct ?? 0);
    const ys = pts.map((p) => p.momentumPct ?? 0);
    const xRange = Math.max(1, ...xs.map((x) => Math.abs(x))) * 1.25;
    const yRange = Math.max(1, ...ys.map((y) => Math.abs(y))) * 1.25;
    const quadColor: Record<string, string> = { Leading: 'rgba(33,214,163,0.10)', Improving: 'rgba(71,123,255,0.10)', Weakening: 'rgba(255,189,89,0.10)', Lagging: 'rgba(255,100,124,0.10)' };
    const quadStroke: Record<string, string> = { Leading: '#21D6A3', Improving: '#477BFF', Weakening: '#FFBD59', Lagging: '#FF647C' };
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const raw = p?.data?.raw;
          if (!raw) return '';
          return `<b>${raw.sector}</b> (${raw.quadrant})<br/>Relatif vs IHSG: ${fmtPct(raw.relativeStrengthPct)}<br/>Momentum 20d: ${fmtPct(raw.momentumPct)}<br/>Trading value: Rp${fmtBig(raw.tradingValue)}<br/>Saham: ${raw.stockCount}<br/><span style="opacity:.6">Klik untuk filter sektor</span>`;
        },
      },
      xAxis: { type: 'value', name: 'Relatif vs IHSG %', min: -xRange, max: xRange, axisLabel: { color: PALETTE.muted, fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, nameTextStyle: { color: PALETTE.muted } },
      yAxis: { type: 'value', name: 'Momentum %', min: -yRange, max: yRange, axisLabel: { color: PALETTE.muted, fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, nameTextStyle: { color: PALETTE.muted } },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: any) => val[2],
          itemStyle: { opacity: 0.85, borderColor: '#E6EDF7', borderWidth: 0.6 },
          emphasis: { focus: 'self' },
          label: { show: true, formatter: (p: any) => p.data?.name ?? '', position: 'top', color: PALETTE.text, fontSize: 9 },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: PALETTE.border, width: 1.2 },
            label: { show: false },
            data: [{ xAxis: 0 }, { yAxis: 0 }],
          },
          markArea: {
            silent: true,
            itemStyle: { opacity: 1 },
            label: { color: PALETTE.muted, fontSize: 9 },
            data: [
              [{ name: 'Leading', coord: [0, 0], itemStyle: { color: quadColor.Leading }, label: { color: quadStroke.Leading, fontWeight: 700 } }, { coord: [xRange, yRange] }],
              [{ name: 'Improving', coord: [-xRange, 0], itemStyle: { color: quadColor.Improving }, label: { color: quadStroke.Improving, fontWeight: 700 } }, { coord: [0, yRange] }],
              [{ name: 'Weakening', coord: [0, -yRange], itemStyle: { color: quadColor.Weakening }, label: { color: quadStroke.Weakening, fontWeight: 700 } }, { coord: [xRange, 0] }],
              [{ name: 'Lagging', coord: [-xRange, -yRange], itemStyle: { color: quadColor.Lagging }, label: { color: quadStroke.Lagging, fontWeight: 700 } }, { coord: [0, 0] }],
            ],
          },
          data: pts.map((p) => ({
            name: p.sector,
            value: [p.relativeStrengthPct ?? 0, p.momentumPct ?? 0, toSize(p.tradingValue)],
            itemStyle: { color: quadStroke[p.quadrant], opacity: sectorFilter === 'ALL' || sectorFilter === p.sector ? 0.88 : 0.28 },
            raw: p,
          })),
        },
        ...pts.filter((p) => p.trail.length >= 2).map((p) => ({
          type: 'line' as const,
          silent: true,
          showSymbol: true,
          symbolSize: 4,
          lineStyle: { color: quadStroke[p.quadrant], type: 'dashed' as const, width: 1, opacity: 0.55 },
          itemStyle: { color: quadStroke[p.quadrant], opacity: 0.7 },
          data: p.trail.map((t) => [t.x, t.y]),
        })),
      ],
    } as EChartsCoreOption;
  }, [model.quadrant, sectorFilter]);

  const bubbleOption = useMemo<EChartsCoreOption>(() => {
    const pts = model.activity.points;
    const caps = pts.map((p) => p.marketCap).filter((x) => x > 0);
    const minLog = caps.length ? Math.min(...caps.map((c) => Math.log10(c))) : 0;
    const maxLog = caps.length ? Math.max(...caps.map((c) => Math.log10(c))) : 1;
    const toSize = (mc: number) => (maxLog === minLog ? 18 : 8 + ((Math.log10(mc) - minLog) / (maxLog - minLog)) * 44);
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const raw = p?.data?.raw;
          if (!raw) return '';
          return `<b>${raw.symbol}</b> · ${raw.name}<br/>${raw.sector}<br/>Return: ${fmtPct(raw.changePct)}<br/>Trading value: Rp${fmtBig(raw.tradingValue)}<br/>Market cap: Rp${fmtBig(raw.marketCap)}<br/><span style="opacity:.6">Klik untuk drill ke emiten</span>`;
        },
      },
      xAxis: { type: 'value', name: 'Daily return %', axisLabel: { color: PALETTE.muted, fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, nameTextStyle: { color: PALETTE.muted } },
      yAxis: { type: 'log', name: 'Trading value (Rp, log)', axisLabel: { color: PALETTE.muted, fontFamily: 'JetBrains Mono', formatter: (v: number) => fmtBig(v) }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, nameTextStyle: { color: PALETTE.muted } },
      series: [{
        type: 'scatter',
        symbolSize: (val: any) => val[2],
        itemStyle: { opacity: 0.78, borderColor: '#E6EDF7', borderWidth: 0.5 },
        emphasis: { focus: 'self' },
        markLine: { silent: true, symbol: 'none', lineStyle: { color: PALETTE.border }, label: { show: false }, data: [{ xAxis: 0 }] },
        data: pts.map((p) => ({
          name: p.symbol,
          value: [p.x, p.y, toSize(p.size)],
          itemStyle: { color: sectorColor.get(p.sector) ?? PALETTE.blue },
          raw: p,
        })),
      }],
    } as EChartsCoreOption;
  }, [model.activity.points, sectorColor]);

  const regimeSegments = useMemo(() => {
    const segs: Array<{ regime: string; count: number; from: string; to: string }> = [];
    for (const p of model.regime.points) {
      const last = segs[segs.length - 1];
      if (last && last.regime === p.regime) { last.count++; last.to = p.date; }
      else segs.push({ regime: p.regime, count: 1, from: p.date, to: p.date });
    }
    return segs;
  }, [model.regime.points]);

  const regimeColor = (r: string) => (r === 'Bullish' ? PALETTE.emerald : r === 'Bearish' ? PALETTE.coral : r === 'High Volatility' ? PALETTE.amber : PALETTE.blue);
  const latestBreadth = model.breadth.latest;
  const stale = breadthPayload?.provenance?.staleDays ?? overview?.freshness?.daysOld ?? null;

  return (
    <div
      className={fullscreen ? 'fixed inset-0 z-50 overflow-y-auto p-4' : 'rounded-2xl p-3 border'}
      style={{ background: `linear-gradient(180deg, ${PALETTE.bg}, #0A1220)`, borderColor: PALETTE.border }}
      data-testid="market-intelligence-command-overview"
    >
      <div className="flex flex-wrap items-end gap-2 mb-3 px-1">
        <div className="mr-auto">
          <div className="text-[14px] font-bold tracking-wide" style={{ color: PALETTE.text }}>MARKET INTELLIGENCE COMMAND</div>
          <div className="text-[10px] font-mono" style={{ color: PALETTE.muted }}>
            IHSG {ihsg ? `${ihsg.close.toLocaleString('id-ID', { maximumFractionDigits: 2 })} (${fmtPct(ihsg.changePct)})` : 'INSUFFICIENT DATA'}
            {overview?.usdIdr ? ` · USD/IDR ${overview.usdIdr.rate.toLocaleString('id-ID')}` : ''}
            {' · '}Snapshot {overview?.freshness?.latestDate ?? 'INSUFFICIENT DATA'}
            {stale != null && stale > 3 && <span style={{ color: PALETTE.amber }}> · STALE {stale} hari</span>}
          </div>
        </div>
        <select className="wt-input !py-1.5 !px-2 !text-[11px] font-mono" style={{ background: PALETTE.surface, color: PALETTE.text }} value={rangeDays} onChange={(e) => setRangeDays(e.target.value)}>
          <option value="30">30D</option><option value="90">90D</option><option value="180">180D</option><option value="250">250D</option>
        </select>
        <select className="wt-input !py-1.5 !px-2 !text-[11px] font-mono" style={{ background: PALETTE.surface, color: PALETTE.text }} value={universe} onChange={(e) => setUniverse(e.target.value)}>
          <option value="150">Universe 150</option><option value="250">Universe 250</option><option value="400">Universe 400</option>
        </select>
        <button type="button" onClick={() => setRefreshTick((t) => t + 1)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px]" style={{ borderColor: PALETTE.border, color: PALETTE.cyan }}>
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
        <button type="button" onClick={() => setFullscreen((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px]" style={{ borderColor: PALETTE.border, color: PALETTE.text }}>
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />} {fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        </button>
      </div>

      {error && (
        <div className="mx-1 mb-3 rounded-lg border px-3 py-2 text-[11px] flex items-center gap-2" style={{ borderColor: PALETTE.coral, color: PALETTE.text, background: 'rgba(255,100,124,0.08)' }}>
          <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: PALETTE.coral }} />
          {error} <button type="button" className="underline ml-1" onClick={() => setRefreshTick((t) => t + 1)}>Coba lagi</button>
        </div>
      )}
      {loading && <div className="px-2 pb-2 text-[11px] font-mono" style={{ color: PALETTE.muted }}>Memuat breadth history (agregasi server)…</div>}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 mb-3 px-1">
        {[
          ['Advancers', latestBreadth ? String(latestBreadth.adv) : 'INSUFFICIENT DATA', PALETTE.emerald],
          ['Decliners', latestBreadth ? String(latestBreadth.dec) : 'INSUFFICIENT DATA', PALETTE.coral],
          ['% > SMA50', latestBreadth?.pctAboveSma50 != null ? `${latestBreadth.pctAboveSma50}%` : 'INSUFFICIENT DATA', PALETTE.cyan],
          ['% > SMA200', latestBreadth?.pctAboveSma200 != null ? `${latestBreadth.pctAboveSma200}%` : 'INSUFFICIENT DATA', PALETTE.blue],
          ['Universe Terpakai', breadthPayload?.universe?.symbolsUsed != null ? `${breadthPayload.universe.symbolsUsed} saham likuid` : 'INSUFFICIENT DATA', PALETTE.violet],
          ['Data Terakhir', breadthPayload?.provenance?.latestDate ?? overview?.freshness?.latestDate ?? 'INSUFFICIENT DATA', stale != null && stale > 3 ? PALETTE.amber : PALETTE.cyan],
        ].map(([label, value, color]) => (
          <div key={label} className="rounded-xl border px-3 py-2" style={{ background: PALETTE.surface, borderColor: PALETTE.border }}>
            <div className="text-[9px] font-mono uppercase" style={{ color: PALETTE.muted }}>{label}</div>
            <div className="font-mono text-[13px] font-bold" style={{ color }}>{value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <CardShell
          title="1 · Market Breadth Divergence"
          subtitle="Advance/Decline, cumulative A/D (kategori laporan), IHSG ternormalisasi, dan % saham di atas SMA — divergensi dihitung dari data, bukan narasi."
          onCsv={() => downloadCsv('breadth-history.csv', ['date', 'netAD', 'cumAD', 'pctSMA50', 'pctSMA200', 'IHSG_rebased'], model.breadth.dates.map((d, i) => [d, model.breadth.netAd[i], model.breadth.cumAd[i], model.breadth.pctAboveSma50[i], model.breadth.pctAboveSma200[i], model.breadth.ihsgRebased[i]]))}
        >
          <div className="flex flex-wrap gap-1.5 mb-2">
            <StatusTextBadge label={`Divergence: ${model.breadth.divergence}`} tone={model.breadth.divergence === 'NEGATIVE' ? 'negative' : model.breadth.divergence === 'POSITIVE' ? 'positive' : 'neutral'} />
            {model.breadth.narrowLeadership && <StatusTextBadge label="Narrow Leadership" tone="warning" />}
            {model.breadth.broadParticipation && <StatusTextBadge label="Broad Participation" tone="positive" />}
          </div>
          <FinancialLineChart
            labels={model.breadth.dates.map((d) => d.slice(5))}
            series={[
              { name: 'Net Advancers (A−D)', values: model.breadth.netAd, areaFill: true },
              { name: 'Cumulative A/D', values: model.breadth.cumAd, yAxisIndex: 1 },
              { name: 'IHSG rebased', values: model.breadth.ihsgRebased, yAxisIndex: 1, dashed: true },
            ]}
            height={240}
            loading={loading}
            emptyMessage="INSUFFICIENT DATA — histori breadth tidak tersedia pada rentang ini."
          />
          <FinancialLineChart
            title="% Saham di Atas SMA50 / SMA200"
            labels={model.breadth.dates.map((d) => d.slice(5))}
            series={[
              { name: '% > SMA50', values: model.breadth.pctAboveSma50 },
              { name: '% > SMA200', values: model.breadth.pctAboveSma200 },
            ]}
            yAxisSuffix="%"
            height={140}
            loading={loading}
            emptyMessage="INSUFFICIENT DATA — butuh ≥200 sesi histori close per saham."
          />
          <AnalyticsPanel a={model.analytics.breadth} title="Market Breadth Divergence" />
        </CardShell>

        <CardShell
          title="2 · Sector Leadership Quadrant"
          subtitle="X = kekuatan relatif vs IHSG (tertimbang trading value), Y = momentum 20 sesi, ukuran bubble = trading value sektor. Klik sektor untuk cross-filter ke peta aktivitas."
          onCsv={() => downloadCsv('sector-quadrant.csv', ['sector', 'relativeStrengthPct', 'momentumPct', 'tradingValue', 'marketCap', 'stockCount', 'quadrant'], model.quadrant.map((q) => [q.sector, q.relativeStrengthPct, q.momentumPct, q.tradingValue, q.marketCap, q.stockCount, q.quadrant]))}
        >
          <EChartBox
            option={quadrantOption}
            height={380}
            loading={loading}
            error={error}
            empty={model.quadrant.length === 0}
            emptyMessage="INSUFFICIENT DATA — snapshot saham kosong."
            exportFilename="sector-quadrant"
            allowSvgExport
            onExportCsv={() => downloadCsv('sector-quadrant.csv', ['sector', 'relativePct', 'momentumPct', 'tradingValue', 'quadrant'], model.quadrant.map((q) => [q.sector, q.relativeStrengthPct, q.momentumPct, q.tradingValue, q.quadrant]))}
            onChartClick={(p: any) => {
              const sector = p?.data?.raw?.sector;
              if (sector) setSectorFilter((prev) => (prev === sector ? 'ALL' : sector));
            }}
          />
          <div className="flex flex-wrap gap-3 mt-1 text-[10px] font-mono" style={{ color: PALETTE.muted }}>
            <span style={{ color: PALETTE.emerald }}>Leading: kuat + momentum +</span>
            <span style={{ color: PALETTE.blue }}>Improving: lemah + momentum +</span>
            <span style={{ color: PALETTE.amber }}>Weakening: kuat + momentum −</span>
            <span style={{ color: PALETTE.coral }}>Lagging: lemah + momentum −</span>
          </div>
          <AnalyticsPanel a={model.analytics.quadrant} title="Sector Leadership Quadrant" />
        </CardShell>

        <CardShell
          title="3 · Market Regime Timeline"
          subtitle="Klasifikasi beraturan dari SMA200 & volatilitas persentil — metodologi ditampilkan penuh di bawah grafik."
          onCsv={() => downloadCsv('regime-timeline.csv', ['date', 'close', 'sma50', 'sma200', 'vol20Ann%', 'volPercentile', 'regime', 'certainty'], model.regime.points.map((p) => [p.date, p.close, p.sma50, p.sma200, p.volatilityPct, p.volatilityPercentile, p.regime, p.certainty]))}
        >
          <FinancialLineChart
            labels={model.regime.points.map((p) => p.date.slice(5))}
            series={[
              { name: 'IHSG close', values: model.regime.points.map((p) => p.close) },
              { name: 'Volatilitas 20d (ann. %)', values: model.regime.points.map((p) => p.volatilityPct), yAxisIndex: 1, areaFill: true },
            ]}
            height={210}
            loading={loading}
            emptyMessage="INSUFFICIENT DATA — histori indeks tidak tersedia."
          />
          <div className="mt-2">
            <div className="flex w-full h-5 rounded overflow-hidden border" style={{ borderColor: PALETTE.border }}>
              {regimeSegments.map((s, i) => (
                <div key={i} title={`${s.regime} · ${s.from} s.d. ${s.to} (${s.count} sesi)`} style={{ width: `${(s.count / Math.max(1, model.regime.points.length)) * 100}%`, background: regimeColor(s.regime), opacity: 0.85 }} />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[9px] font-mono" style={{ color: PALETTE.muted }}>
              {(['Bullish', 'Bearish', 'Sideways', 'High Volatility'] as const).map((r) => (
                <span key={r}><span style={{ color: regimeColor(r) }}>■</span> {r}</span>
              ))}
              <span>transisi: {model.regime.transitions.length}</span>
            </div>
            {model.regime.transitions.length > 0 && (
              <div className="mt-1 space-y-0.5">
                {model.regime.transitions.slice(-4).map((t, i) => (
                  <div key={i} className="text-[10px] font-mono" style={{ color: PALETTE.muted }}>{t.date} · {t.from} → {t.to}</div>
                ))}
              </div>
            )}
            <div className="text-[9px] mt-1 leading-snug" style={{ color: PALETTE.muted }}>{model.regime.methodology}</div>
          </div>
          <AnalyticsPanel a={model.analytics.regime} title="Market Regime Timeline" />
        </CardShell>

        <CardShell
          title="4 · Market Activity Bubble Map"
          subtitle="X = daily return, Y = trading value (log), ukuran = kapitalisasi pasar, warna = sektor IDX-IC. Klik bubble untuk drill ke emiten."
          onCsv={() => downloadCsv('activity-bubble.csv', ['symbol', 'name', 'sector', 'changePct', 'tradingValue', 'marketCap'], model.activity.points.map((p) => [p.symbol, p.name, p.sector, p.changePct, p.tradingValue, p.marketCap]))}
        >
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" style={{ background: PALETTE.bg, color: PALETTE.text }} value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
              <option value="ALL">Semua Sektor</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" style={{ background: PALETTE.bg, color: PALETTE.text }} value={liquidity} onChange={(e) => setLiquidity(e.target.value)}>
              <option value="0">Likuiditas: semua</option>
              <option value="1000000000">TV ≥ Rp1 miliar</option>
              <option value="10000000000">TV ≥ Rp10 miliar</option>
              <option value="100000000000">TV ≥ Rp100 miliar</option>
            </select>
            <span className="text-[10px] font-mono" style={{ color: PALETTE.muted }}>
              {model.activity.totalMatching} saham cocok{model.activity.truncated ? ' · ditampilkan 400 terlikuid' : ''}
              {sectorFilter !== 'ALL' && <> · filter: <button type="button" className="underline" style={{ color: PALETTE.cyan }} onClick={() => setSectorFilter('ALL')}>{sectorFilter} ✕</button></>}
            </span>
          </div>
          <EChartBox
            option={bubbleOption}
            height={360}
            loading={loading}
            error={error}
            empty={model.activity.points.length === 0}
            emptyMessage="INSUFFICIENT DATA — tidak ada saham lolos filter (return/trading value/market cap harus tersedia)."
            exportFilename="market-activity-bubble"
            allowSvgExport
            onExportCsv={() => downloadCsv('activity-bubble.csv', ['symbol', 'sector', 'changePct', 'tradingValue', 'marketCap'], model.activity.points.map((p) => [p.symbol, p.sector, p.changePct, p.tradingValue, p.marketCap]))}
            onChartClick={(p: any) => {
              const sym = p?.data?.raw?.symbol;
              if (sym) navigate(`/stocks/${sym}`);
            }}
          />
          <AnalyticsPanel a={model.analytics.activity} title="Market Activity Bubble Map" />
        </CardShell>
      </div>
    </div>
  );
}
