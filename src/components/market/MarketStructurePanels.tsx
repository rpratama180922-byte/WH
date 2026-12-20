import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { Panel, SectionHeader, StatusTextBadge, EChartBox } from '../ui/TerminalPrimitives.tsx';
import { FinancialWaterfall } from '../../components/charts/index.ts';
import {
  buildHierarchicalTreemap,
  buildIndexContributions,
  buildPriceVolumeConviction,
  buildReturnDistribution,
  buildStructureAnnotations,
  type DistributionMetric,
  type TreemapColorMetric,
  type TreemapSizeMetric,
} from '../../lib/marketStructure.ts';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import type { LWBar } from '../ui/TerminalPrimitives.tsx';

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

const SIZE_LABELS: Record<TreemapSizeMetric, string> = {
  MARKET_CAP: 'Market Cap',
  TRADING_VALUE: 'Trading Value',
  VOLUME: 'Volume',
};

function colorForReturn(v: number | null, min: number, max: number): string {
  if (v == null) return '#334155';
  const t = max === min ? 0.5 : Math.min(1, Math.max(0, (v - min) / (max - min)));
  // coral (#FF647C) -> slate (#1E293B) -> emerald (#21D6A3)
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t);
  const c1 = t < 0.5 ? [255, 100, 124] : [30, 41, 59];
  const c2 = t < 0.5 ? [30, 41, 59] : [33, 214, 163];
  const k = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  return `rgb(${lerp(c1[0], c2[0])},${lerp(c1[1], c2[1])},${lerp(c1[2], c2[2])})`;
}

export function MarketStructureTreemap({ stocks, selectedSector, onSelectSector, loading }: {
  stocks: StockSummary[];
  selectedSector: string;
  onSelectSector: (sector: string) => void;
  loading?: boolean;
}) {
  const navigate = useNavigate();
  const [sizeMetric, setSizeMetric] = useState<TreemapSizeMetric>('MARKET_CAP');
  const [colorMetric, setColorMetric] = useState<TreemapColorMetric>('DAILY');

  const built = useMemo(() => buildHierarchicalTreemap({ stocks: stocks as any, sizeMetric, colorMetric }), [stocks, sizeMetric, colorMetric]);
  const colorBounds = useMemo(() => {
    const vals: number[] = [];
    for (const s of built.tree) for (const i of s.children) for (const l of i.children) if (l.colorValue != null) vals.push(l.colorValue);
    if (!vals.length) return { min: -1, max: 1 };
    const sorted = [...vals].sort((a, b) => a - b);
    const lo = sorted[Math.floor(sorted.length * 0.05)] ?? sorted[0];
    const hi = sorted[Math.floor(sorted.length * 0.95)] ?? sorted[sorted.length - 1];
    const pad = Math.max(0.5, (hi - lo) * 0.1);
    return { min: Math.min(lo - pad, -0.1), max: Math.max(hi + pad, 0.1) };
  }, [built]);

  const option = useMemo<EChartsCoreOption>(() => {
    const mapLeaf = (l: any) => ({
      name: l.name,
      value: l.value,
      rawLevel: 'ISSUER',
      raw: l.raw,
      itemStyle: { color: colorForReturn(l.colorValue, colorBounds.min, colorBounds.max) },
    });
    const mapIndustry = (ind: any) => ({
      name: ind.name,
      value: ind.value,
      rawLevel: 'INDUSTRY',
      itemStyle: { color: colorForReturn(ind.colorValue, colorBounds.min, colorBounds.max) },
      children: ind.children.map(mapLeaf),
    });
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const d = p?.data;
          if (!d) return '';
          if (d.rawLevel === 'ISSUER') {
            return `<b>${d.name}</b><br/>${d.raw.sector} · ${d.raw.industry}<br/>Ukuran (${SIZE_LABELS[sizeMetric]}): ${Number(d.value).toLocaleString('id-ID')}<br/>Warna (${colorMetric === 'DAILY' ? 'return harian' : 'momentum 20D'}): ${d.raw.colorValue != null ? `${d.raw.colorValue}%` : 'INSUFFICIENT DATA'}<br/><span style="opacity:.6">Klik untuk drill ke emiten · klik node induk untuk zoom</span>`;
          }
          return `<b>${d.name}</b><br/>Level: ${d.rawLevel}<br/>Agregat ${SIZE_LABELS[sizeMetric]}: ${Number(d.value).toLocaleString('id-ID')}`;
        },
      },
      series: [{
        type: 'treemap',
        nodeClick: 'zoomToNode',
        breadcrumb: { show: true, top: 2, itemStyle: { color: '#111A2B', borderColor: '#22304F', textStyle: { color: '#E6EDF7' } } },
        left: 2, right: 2, top: 26, bottom: 2,
        levels: [
          { itemStyle: { borderColor: '#080D18', borderWidth: 3, gapWidth: 3 }, upperLabel: { show: true, height: 18, color: '#E6EDF7', fontFamily: 'JetBrains Mono', fontSize: 11, fontWeight: 700 } },
          { itemStyle: { borderColor: '#080D18', borderWidth: 1.5, gapWidth: 1.5 }, upperLabel: { show: true, height: 14, color: '#E6EDF7', fontSize: 9 } },
          { itemStyle: { borderColor: 'rgba(8,13,24,0.75)', borderWidth: 0.8, gapWidth: 0.8 } },
        ],
        label: { show: true, color: '#E6EDF7', fontFamily: 'JetBrains Mono', fontSize: 9, formatter: (p: any) => p.data?.rawLevel === 'ISSUER' ? p.name : '' },
        itemStyle: { borderColor: '#080D18', borderWidth: 1 },
        data: built.tree.map((s) => ({
          name: s.name,
          value: s.value,
          rawLevel: 'SECTOR',
          itemStyle: { color: colorForReturn(s.colorValue, colorBounds.min, colorBounds.max) },
          children: s.children.map(mapIndustry),
        })),
      }],
    } as EChartsCoreOption;
  }, [built, colorBounds, sizeMetric, colorMetric]);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 mb-2 px-1">
        <div className="text-[11px] font-semibold text-[var(--wt-text)] mr-auto">
          Hierarchical Market Treemap — Sector → Industry → Issuer
          <div className="text-[10px] font-normal text-[var(--wt-muted)]">Klik sektor/indutri untuk zoom (breadcrumb untuk kembali) · klik emiten untuk drill-down</div>
        </div>
        <label className="text-[10px] font-mono text-[var(--wt-muted)]">Ukuran
          <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={sizeMetric} onChange={(e) => setSizeMetric(e.target.value as TreemapSizeMetric)}>
            <option value="MARKET_CAP">Market Cap</option>
            <option value="TRADING_VALUE">Trading Value</option>
            <option value="VOLUME">Volume</option>
          </select>
        </label>
        <label className="text-[10px] font-mono text-[var(--wt-muted)]">Warna (return)
          <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={colorMetric} onChange={(e) => setColorMetric(e.target.value as TreemapColorMetric)}>
            <option value="DAILY">Harian (%)</option>
            <option value="PERIOD_20D">Momentum 20 sesi (%)</option>
          </select>
        </label>
        <button type="button" className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)]"
          onClick={() => downloadCsv('market-treemap.csv', ['sector', 'industry', 'symbol', 'size', 'colorValue'], built.tree.flatMap((s) => s.children.flatMap((i) => i.children.map((l) => [s.name, i.name, l.symbol, l.value, l.colorValue]))))}>
          <Download className="w-3 h-3" /> CSV
        </button>
      </div>
      <EChartBox
        option={option}
        height={330}
        loading={loading}
        empty={built.issuerCount === 0}
        emptyMessage="INSUFFICIENT DATA — tidak ada emiten dengan ukuran terpilih yang tersedia."
        exportFilename="market-structure-treemap"
        allowSvgExport
        testId="market-structure-treemap"
        onChartClick={(p: any) => {
          const d = p?.data;
          if (!d) return;
          if (d.rawLevel === 'ISSUER' && d.raw?.symbol) {
            navigate(`/stocks/${d.raw.symbol}`);
          } else if (d.rawLevel === 'SECTOR') {
            onSelectSector(selectedSector === d.name ? 'ALL' : d.name);
          }
        }}
      />
      <div className="flex items-center gap-2 mt-1 px-1 text-[9px] font-mono text-[var(--wt-muted)]">
        <span>{colorBounds.min.toFixed(1)}%</span>
        <span className="flex-1 h-2 rounded-full" style={{ background: 'linear-gradient(90deg,#FF647C,#1E293B,#21D6A3)' }} />
        <span>+{colorBounds.max.toFixed(1)}%</span>
        <span className="ml-2">{built.issuerCount} emiten · {built.excludedCount} dikecualikan (ukuran tidak tersedia)</span>
      </div>
      <div className="text-[9px] text-[var(--wt-muted)] px-1 mt-0.5">{built.methodology}</div>
    </div>
  );
}

export function PriceVolumeConvictionPanel({ bars, symbol, indexName, loading }: {
  bars: LWBar[];
  symbol: string;
  indexName?: string;
  loading?: boolean;
}) {
  const [rangeDays, setRangeDays] = useState<string>('120');
  const built = useMemo(
    () => buildPriceVolumeConviction({ bars: bars as any, rangeDays: Number(rangeDays) || 120 }),
    [bars, rangeDays]
  );
  const option = useMemo<EChartsCoreOption>(() => {
    const pts = built.points;
    const breakoutDates = new Set(built.markers.filter((m) => m.type === 'BREAKOUT_UP').map((m) => m.date));
    const divergenceDates = new Set(built.markers.filter((m) => m.type === 'PRICE_VOLUME_DIVERGENCE').map((m) => m.date));
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
      legend: { textStyle: { color: '#8FA3BF' }, top: 0 },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: [{ left: 54, right: 54, top: 34, height: '58%' }, { left: 54, right: 54, top: '72%', height: '18%' }],
      xAxis: [
        { type: 'category', data: pts.map((p) => p.date.slice(5)), gridIndex: 0, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono', hideOverlap: true }, axisLine: { lineStyle: { color: '#22304F' } } },
        { type: 'category', data: pts.map((p) => p.date.slice(5)), gridIndex: 1, axisLabel: { show: false }, axisLine: { lineStyle: { color: '#22304F' } } },
      ],
      yAxis: [
        { type: 'value', gridIndex: 0, scale: true, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
        { type: 'value', gridIndex: 1, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
        { type: 'value', gridIndex: 0, position: 'right', axisLabel: { color: '#FFBD59', fontFamily: 'JetBrains Mono', formatter: '{value}×' }, splitLine: { show: false } },
      ],
      series: [
        {
          name: 'Close', type: 'line', xAxisIndex: 0, yAxisIndex: 0, smooth: true, symbol: 'none',
          lineStyle: { color: '#25D9F8', width: 1.8 }, itemStyle: { color: '#25D9F8' },
          data: pts.map((p) => p.close),
          markPoint: {
            symbolSize: 9,
            label: { show: true, fontSize: 8, color: '#E6EDF7' },
            data: [
              ...pts.map((p, i) => breakoutDates.has(p.date) ? { coord: [i, p.close], value: 'BO' } : null).filter(Boolean),
            ].map((d: any) => ({ ...d, itemStyle: { color: '#FF647C' }, label: { formatter: 'breakout' } })),
          },
        },
        { name: 'MA20', type: 'line', xAxisIndex: 0, yAxisIndex: 0, smooth: true, symbol: 'none', lineStyle: { color: '#477BFF', width: 1.2 }, itemStyle: { color: '#477BFF' }, data: pts.map((p) => p.ma20) },
        { name: 'MA50', type: 'line', xAxisIndex: 0, yAxisIndex: 0, smooth: true, symbol: 'none', lineStyle: { color: '#A78BFA', width: 1.2 }, itemStyle: { color: '#A78BFA' }, data: pts.map((p) => p.ma50) },
        {
          name: 'Volume', type: 'bar', xAxisIndex: 1, yAxisIndex: 1,
          data: pts.map((p, i) => ({
            value: p.volume ?? 0,
            itemStyle: { color: i === 0 || p.close >= pts[i - 1].close ? 'rgba(33,214,163,0.55)' : 'rgba(255,100,124,0.55)' },
          })),
        },
        {
          name: 'Relative Volume', type: 'line', xAxisIndex: 0, yAxisIndex: 2, smooth: true, symbol: 'none',
          lineStyle: { color: '#FFBD59', width: 1.4, type: 'dashed' }, itemStyle: { color: '#FFBD59' },
          markPoint: {
            symbol: 'triangle', symbolSize: 11,
            label: { show: true, fontSize: 8, color: '#FFBD59', formatter: 'divergensi' },
            data: pts.map((p, i) => divergenceDates.has(p.date) ? { coord: [i, p.relativeVolume ?? 1], value: 'DV' } : null).filter(Boolean).map((d: any) => ({ ...d, itemStyle: { color: '#FFBD59' } })),
          },
          data: pts.map((p) => p.relativeVolume),
        },
      ],
    } as EChartsCoreOption;
  }, [built]);

  return (
    <Panel>
      <SectionHeader
        title={`Price-Volume Conviction — ${indexName ?? symbol} (${symbol})`}
        meta={['Harga & volume terobservasi · interpretasi divergensi berlabel eksplisit']}
        actions={
          <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" value={rangeDays} onChange={(e) => setRangeDays(e.target.value)}>
            <option value="60">60 sesi</option><option value="120">120 sesi</option><option value="250">250 sesi</option>
          </select>
        }
      />
      <div className="p-3">
        <EChartBox
          option={option}
          height={320}
          loading={loading}
          empty={built.points.length === 0}
          emptyMessage="INSUFFICIENT DATA — histori indeks tidak tersedia."
          exportFilename="price-volume-conviction"
          allowSvgExport
          testId="price-volume-conviction"
        />
        <div className="flex flex-wrap gap-1.5 mt-2">
          {built.markers.slice(-6).map((m, i) => (
            <StatusTextBadge key={i} label={`${m.date} · ${m.type.replace(/_/g, ' ')}`} tone={m.type === 'BREAKOUT_UP' ? 'positive' : 'warning'} />
          ))}
          {built.markers.length === 0 && <span className="text-[10px] text-[var(--wt-muted)]">Tidak ada breakout 20-sesi pada jendela terpilih.</span>}
        </div>
        <div className="text-[9px] text-[var(--wt-muted)] mt-1">{built.methodology} Marker breakout & divergensi adalah anotasi terprogram dari data yang sama — bukan sinyal beli/jual.</div>
      </div>
    </Panel>
  );
}

export function ReturnDistributionPanel({ stocks, sectorFilter, loading }: {
  stocks: StockSummary[];
  sectorFilter: string;
  loading?: boolean;
}) {
  const navigate = useNavigate();
  const [metric, setMetric] = useState<DistributionMetric>('DAILY');
  const universeDist = useMemo(() => buildReturnDistribution({ stocks: stocks as any, metric, sectorFilter: 'ALL' }), [stocks, metric]);
  const sectorDist = useMemo(
    () => (sectorFilter !== 'ALL' ? buildReturnDistribution({ stocks: stocks as any, metric, sectorFilter }) : null),
    [stocks, metric, sectorFilter]
  );
  const active = sectorFilter === 'ALL' ? universeDist : (sectorDist ?? universeDist);
  const option = useMemo<EChartsCoreOption>(() => {
    const bins = active.bins;
    const centers = bins.map((b) => (b.from + b.to) / 2);
    const series: any[] = [{
      name: sectorFilter === 'ALL' ? 'Universe' : sectorFilter,
      type: 'bar',
      barWidth: '85%',
      itemStyle: { color: '#477BFF', opacity: 0.8 },
      data: bins.map((b, i) => [centers[i], b.count]),
    }];
    series.push({
      name: sectorFilter === 'ALL' ? 'KDE universe' : `KDE ${sectorFilter}`,
      type: 'line', smooth: true, symbol: 'none',
      lineStyle: { color: '#25D9F8', width: 2 }, itemStyle: { color: '#25D9F8' },
      data: active.kde.map((k) => [k.x, k.density]),
    });
    if (sectorFilter !== 'ALL' && universeDist.kde.length) {
      series.push({
        name: 'KDE universe (pembanding)',
        type: 'line', smooth: true, symbol: 'none',
        lineStyle: { color: '#A78BFA', width: 1.6, type: 'dashed' }, itemStyle: { color: '#A78BFA' },
        data: universeDist.kde.map((k) => [k.x, k.density]),
      });
    }
    const p25 = sectorFilter === 'ALL' ? active.percentiles.p25 : universeDist.percentiles.p25;
    const p50 = sectorFilter === 'ALL' ? active.percentiles.p50 : universeDist.percentiles.p50;
    const p75 = sectorFilter === 'ALL' ? active.percentiles.p75 : universeDist.percentiles.p75;
    return {
      tooltip: { trigger: 'axis' },
      legend: { textStyle: { color: '#8FA3BF' }, top: 0 },
      xAxis: { type: 'value', name: metric === 'DAILY' ? 'Return harian %' : 'Momentum 20 sesi %', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: '#8FA3BF' }, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      yAxis: { type: 'value', name: 'Frekuensi saham', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, nameTextStyle: { color: '#8FA3BF' } },
      series: series.map((s, i) => i === 0 ? {
        ...s,
        markLine: {
          silent: true, symbol: 'none',
          lineStyle: { color: '#FFBD59', width: 1.2, type: 'dashed' },
          label: { color: '#FFBD59', fontSize: 8, fontFamily: 'JetBrains Mono' },
          data: [
            ...(p25 != null ? [{ xAxis: p25, label: { formatter: `P25 ${p25}%` } }] : []),
            ...(p50 != null ? [{ xAxis: p50, label: { formatter: `median ${p50}%` } }] : []),
            ...(p75 != null ? [{ xAxis: p75, label: { formatter: `P75 ${p75}%` } }] : []),
          ],
        },
      } : s),
    } as EChartsCoreOption;
  }, [active, universeDist, sectorFilter, metric]);

  return (
    <Panel>
      <SectionHeader
        title="Market Return Distribution"
        meta={[`${active.sampleSize} observasi · ${metric === 'DAILY' ? 'return harian snapshot' : 'momentum 20 sesi snapshot'}`]}
        actions={
          <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" value={metric} onChange={(e) => setMetric(e.target.value as DistributionMetric)}>
            <option value="DAILY">Return Harian (%)</option>
            <option value="MOMENTUM_20D">Momentum 20 Sesi (%)</option>
          </select>
        }
      />
      <div className="p-3">
        {active.status === 'OK' ? (
          <>
            <EChartBox option={option} height={290} loading={loading} exportFilename="return-distribution" allowSvgExport testId="return-distribution" />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {Object.entries(active.percentiles).map(([kLabel, v]) => (
                <StatusTextBadge key={kLabel} label={`${kLabel.toUpperCase()} ${v != null ? `${v}%` : 'INSUFFICIENT DATA'}`} tone="info" />
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2 text-[11px]">
              <div className="rounded-lg border border-[var(--wt-positive)]/30 bg-[var(--wt-positive)]/5 px-2.5 py-2">
                <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Tail atas (klik untuk drill)</div>
                {active.tails.top.map((t) => (
                  <button key={t.symbol} type="button" className="block font-mono text-[11px] text-[var(--wt-text)] hover:underline" onClick={() => navigate(`/stocks/${t.symbol}`)}>{t.symbol} {t.value}%</button>
                ))}
              </div>
              <div className="rounded-lg border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 px-2.5 py-2">
                <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Tail bawah</div>
                {active.tails.bottom.map((t) => (
                  <button key={t.symbol} type="button" className="block font-mono text-[11px] text-[var(--wt-text)] hover:underline" onClick={() => navigate(`/stocks/${t.symbol}`)}>{t.symbol} {t.value}%</button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — {active.methodology}</div>
        )}
        <div className="text-[9px] text-[var(--wt-muted)] mt-1">{active.methodology}</div>
      </div>
    </Panel>
  );
}

export function IndexContributionPanel({ stocks, indexSymbol, indexChangePct, loading }: {
  stocks: StockSummary[];
  indexSymbol: string;
  indexChangePct: number | null;
  loading?: boolean;
}) {
  const navigate = useNavigate();
  const built = useMemo(
    () => buildIndexContributions({ stocks: stocks as any, indexSymbol, indexChangePct }),
    [stocks, indexSymbol, indexChangePct]
  );
  const steps = useMemo(() => {
    const steps: Array<{ label: string; value: number; kind: 'start' | 'delta' | 'total'; meta?: string }> = [
      { label: 'Mulai 0', value: 0, kind: 'start' },
    ];
    for (const c of built.topPositive) steps.push({ label: c.symbol, value: Math.round(c.contributionPp * 100) / 100, kind: 'delta', meta: `w ${c.weightProxyPct}% × ${c.returnPct}%` });
    for (const c of built.topNegative) steps.push({ label: c.symbol, value: Math.round(c.contributionPp * 100) / 100, kind: 'delta', meta: `w ${c.weightProxyPct}% × ${c.returnPct}%` });
    const shown = new Set([...built.topPositive, ...built.topNegative].map((c) => c.symbol));
    const rest = built.contributors.filter((c) => !shown.has(c.symbol)).reduce((a, c) => a + c.contributionPp, 0);
    if (Math.abs(rest) > 0.0001) steps.push({ label: `Lainnya (${built.memberCount - shown.size})`, value: Math.round(rest * 100) / 100, kind: 'delta', meta: 'Agregat konstituen di luar top-10' });
    if (built.proxyIndexReturnPct != null) steps.push({ label: 'Indeks (proksi)', value: Math.round(built.proxyIndexReturnPct * 100) / 100, kind: 'total', meta: `Residu vs indeks resmi: ${built.residualPp ?? 'INSUFFICIENT DATA'}pp` });
    return steps;
  }, [built]);

  return (
    <Panel>
      <SectionHeader
        title={`Index Contribution Waterfall — ${indexSymbol}`}
        meta={[built.status === 'OK' ? `${built.memberCount} konstituen terukur (bobot proksi market-cap)` : 'INSUFFICIENT DATA']}
        actions={
          <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)]"
            onClick={() => downloadCsv('index-contributions.csv', ['symbol', 'sector', 'weightProxyPct', 'returnPct', 'contributionPp'], built.contributors.map((c) => [c.symbol, c.sector, c.weightProxyPct, c.returnPct, c.contributionPp]))}>
            <Download className="w-3 h-3" /> CSV
          </button>
        }
      />
      <div className="p-3">
        {built.status === 'OK' ? (
          <>
            <FinancialWaterfall
              title={undefined}
              steps={steps}
              valueFormatter={(v: number) => `${v.toFixed(2)}pp`}
              height={300}
              loading={loading}
              emptyMessage="INSUFFICIENT DATA — kontribusi tidak terhitung."
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              <StatusTextBadge label={`Proxy index return ${built.proxyIndexReturnPct}%`} tone="info" />
              <StatusTextBadge label={`Residu vs resmi ${built.residualPp ?? 'INSUFFICIENT DATA'}pp`} tone="warning" />
              <StatusTextBadge label={`Top-5 konsentrasi kontribusi + ${built.top5ConcentrationPct ?? '—'}%`} tone="neutral" />
              <StatusTextBadge label={`HHI bobot ${built.weightHhi ?? '—'}`} tone="neutral" />
            </div>
            <div className="overflow-auto mt-2">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-right">Weight % (proksi)</th><th className="p-2 text-right">Return %</th><th className="p-2 text-right">Kontribusi (pp)</th></tr></thead>
                <tbody>
                  {[...built.topPositive, ...built.topNegative].map((c) => (
                    <tr key={c.symbol} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => navigate(`/stocks/${c.symbol}`)}>
                      <td className="p-2 font-mono font-semibold text-[var(--wt-text)]">{c.symbol}</td>
                      <td className="p-2 text-[var(--wt-muted)]">{c.sector}</td>
                      <td className="p-2 text-right font-mono">{c.weightProxyPct}%</td>
                      <td className="p-2 text-right font-mono">{c.returnPct}%</td>
                      <td className="p-2 text-right font-mono font-semibold" style={{ color: c.contributionPp >= 0 ? '#21D6A3' : '#FF647C' }}>{c.contributionPp > 0 ? '+' : ''}{c.contributionPp}pp</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — {built.methodology}</div>
        )}
        <div className="text-[9px] text-[var(--wt-muted)] mt-1">{built.methodology}</div>
      </div>
    </Panel>
  );
}

export function StructureAnnotationsStrip({ stocks, indexSymbol, indexChangePct, bars }: {
  stocks: StockSummary[];
  indexSymbol: string;
  indexChangePct: number | null;
  bars: LWBar[];
}) {
  const contributions = useMemo(
    () => buildIndexContributions({ stocks: stocks as any, indexSymbol, indexChangePct }),
    [stocks, indexSymbol, indexChangePct]
  );
  const annotations = useMemo(
    () => buildStructureAnnotations({ stocks: stocks as any, contributions, indexBars: bars as any }),
    [stocks, contributions, bars]
  );
  if (!annotations.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {annotations.map((a) => (
        <span key={a.id} className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px]" style={{ borderColor: 'var(--wt-border)', background: '#111A2B', color: '#E6EDF7' }} title={a.detail}>
          <StatusTextBadge label={a.title} tone={a.tone} />
          <span className="text-[var(--wt-muted)] max-w-[420px] truncate">{a.detail}</span>
        </span>
      ))}
    </div>
  );
}
