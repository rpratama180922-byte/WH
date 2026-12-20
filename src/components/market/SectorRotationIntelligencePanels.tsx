import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { Panel, SectionHeader, StatusTextBadge, EChartBox } from '../ui/TerminalPrimitives.tsx';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import {
  buildLeadershipBump,
  buildPortfolioSectorOverlay,
  buildRotationQuadrant,
  buildSeasonalityProxy,
  buildSeasonalitySimulated,
  buildSectorBreadthDecomposition,
  type RotationPeriod,
  type SectorItem,
} from '../../lib/sectorRotationIntelligence.ts';
import { formatPct } from '../../lib/finance.ts';

const PERIODS: RotationPeriod[] = ['1M', '3M', '1Y'];
const QUAD_COLORS: Record<string, string> = { LEADING: '#21D6A3', IMPROVING: '#25D9F8', WEAKENING: '#FFBD59', LAGGING: '#FF647C' };

export function SectorRotationIntelligencePanels({ sectors, stocks, holdings, selectedSector, onSelectSector }: {
  sectors: SectorItem[];
  stocks: StockSummary[];
  holdings: Array<{ sectorName: string; weightPct: number | null; unrealizedPnlPct: number | null }>;
  selectedSector: string | null;
  onSelectSector: (nameId: string) => void;
}) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<RotationPeriod>('1M');
  const [seasonMode, setSeasonMode] = useState<'ACTUAL' | 'SIMULATED'>('ACTUAL');

  const quadrant = useMemo(() => buildRotationQuadrant({ sectors, period }), [sectors, period]);
  const leadership = useMemo(() => buildLeadershipBump({ sectors }), [sectors]);
  const heatActual = useMemo(() => buildSeasonalityProxy({ sectors }), [sectors]);
  const heatSim = useMemo(() => buildSeasonalitySimulated({ sectors }), [sectors]);
  const heat = seasonMode === 'ACTUAL' ? heatActual : heatSim;
  const breadth = useMemo(() => buildSectorBreadthDecomposition({ sectors, stocks }), [sectors, stocks]);
  const overlay = useMemo(() => buildPortfolioSectorOverlay({ sectors, holdings }), [sectors, holdings]);

  const quadrantOption = useMemo<EChartsCoreOption>(() => {
    const pts = quadrant.points;
    const xs = pts.map((p) => p.rs); const ys = pts.map((p) => p.momentum);
    const padX = Math.max(1, (Math.max(...xs, 1) - Math.min(...xs, -1)) * 0.15);
    const padY = Math.max(1, (Math.max(...ys, 1) - Math.min(...ys, -1)) * 0.15);
    return {
      tooltip: { formatter: (p: any) => { const d = p?.data?.raw; if (!d) return ''; return `<b>${d.nameId}</b> (${d.code})<br/>RS vs rata-rata sektor: ${d.rs}%<br/>Momentum ${period}: ${d.momentum}%<br/>Kuadran: ${d.quadrant}<br/>Persentil RS: P${d.percentileRs} · Persentil Momentum: P${d.percentileMomentum}<br/>Market cap: ${(d.marketCap / 1e12).toFixed(1)}T`; } },
      grid: { left: 55, right: 30, top: 30, bottom: 45 },
      xAxis: { type: 'value', name: `RS vs rata-rata 11 sektor (${period})`, nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: '#8FA3BF', fontSize: 10 }, axisLabel: { color: '#8FA3BF', formatter: '{value}%' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, min: Math.min(...xs, 0) - padX, max: Math.max(...xs, 0) + padX },
      yAxis: { type: 'value', name: `Momentum ${period} (%)`, nameTextStyle: { color: '#8FA3BF', fontSize: 10 }, axisLabel: { color: '#8FA3BF', formatter: '{value}%' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } }, min: Math.min(...ys, 0) - padY, max: Math.max(...ys, 0) + padY },
      series: [{
        type: 'scatter',
        symbolSize: (v: any[]) => Math.max(18, Math.min(46, Math.sqrt((v[2] || 1e12) / 1e12) * 8)),
        data: pts.map((p) => ({ value: [p.rs, p.momentum, p.marketCap], raw: p, itemStyle: { color: QUAD_COLORS[p.quadrant], opacity: selectedSector && selectedSector !== p.nameId ? 0.25 : 0.9, borderColor: selectedSector === p.nameId ? '#E6EDF7' : 'transparent', borderWidth: selectedSector === p.nameId ? 2 : 0 }, label: { show: true, formatter: p.code, color: '#E6EDF7', fontSize: 9, fontFamily: 'JetBrains Mono' } })),
        markLine: { silent: true, symbol: 'none', lineStyle: { color: 'rgba(230,237,247,0.35)', type: 'dashed' }, label: { color: '#8FA3BF', fontSize: 9 }, data: [{ xAxis: 0, name: 'RS=0' }, { yAxis: 0, name: 'Mom=0' }] },
        markArea: { silent: true, itemStyle: { opacity: 0.04 }, data: [
          [{ name: 'Leading', xAxis: 0, yAxis: 0, itemStyle: { color: '#21D6A3' } }, { xAxis: Math.max(...xs, 0) + padX, yAxis: Math.max(...ys, 0) + padY }],
          [{ name: 'Improving', xAxis: Math.min(...xs, 0) - padX, yAxis: 0, itemStyle: { color: '#25D9F8' } }, { xAxis: 0, yAxis: Math.max(...ys, 0) + padY }],
          [{ name: 'Lagging', xAxis: Math.min(...xs, 0) - padX, yAxis: Math.min(...ys, 0) - padY, itemStyle: { color: '#FF647C' } }, { xAxis: 0, yAxis: 0 }],
          [{ name: 'Weakening', xAxis: 0, yAxis: Math.min(...ys, 0) - padY, itemStyle: { color: '#FFBD59' } }, { xAxis: Math.max(...xs, 0) + padX, yAxis: 0 }],
        ] },
      }],
    } as EChartsCoreOption;
  }, [quadrant, period, selectedSector]);

  const bumpOption = useMemo<EChartsCoreOption>(() => {
    const periods = ['1Y', '6M*', '3M', '1M']; // chronological left->right (6M* = estimated proxy)
    return {
      tooltip: { trigger: 'axis' },
      legend: { show: false },
      grid: { left: 55, right: 90, top: 20, bottom: 30 },
      xAxis: { type: 'category', data: periods, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' } },
      yAxis: { type: 'value', inverse: true, min: 1, max: 11, interval: 1, name: 'Rank', axisLabel: { color: '#8FA3BF' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      series: leadership.rows.map((r) => {
        const latest = (r.ranks as any)['1M'] ?? 99;
        const color = latest <= 3 ? '#21D6A3' : latest >= 9 ? '#FF647C' : '#25D9F8';
        return {
          name: r.code, type: 'line', symbol: 'circle', symbolSize: 7,
          lineStyle: { width: selectedSector === r.nameId ? 3 : 1.5, color, opacity: selectedSector && selectedSector !== r.nameId ? 0.2 : 0.9 },
          itemStyle: { color },
          endLabel: { show: true, formatter: `${r.code} #${r.ranks['1M'] ?? '—'}`, color, fontSize: 9, fontFamily: 'JetBrains Mono' },
          data: periods.map((p) => (r.ranks as any)[p]),
        };
      }),
    } as EChartsCoreOption;
  }, [leadership, selectedSector]);

  const heatOption = useMemo<EChartsCoreOption>(() => {
    const cols = heat.columns;
    const rows = heat.rows;
    const data: any[] = [];
    let min = 0, max = 0;
    rows.forEach((r, yi) => cols.forEach((c, xi) => { const v = r.values[c]; if (v != null) { min = Math.min(min, v); max = Math.max(max, v); } data.push([xi, yi, v]); }));
    const bound = Math.max(Math.abs(min), Math.abs(max), 1);
    return {
      tooltip: { formatter: (p: any) => { const d = p?.data; if (!d) return ''; return `<b>${rows[d[1]].nameId}</b><br/>${cols[d[0]]}: ${d[2] == null ? 'MISSING' : Number(d[2]).toFixed(2) + '%'}`; } },
      grid: { left: 130, right: 30, top: 20, bottom: 35 },
      xAxis: { type: 'category', data: cols, axisLabel: { color: '#8FA3BF', fontSize: 10 } },
      yAxis: { type: 'category', data: rows.map((r) => r.nameId), axisLabel: { color: '#8FA3BF', fontSize: 9 } },
      visualMap: { min: -bound, max: bound, calculable: false, orient: 'horizontal', left: 'center', bottom: 0, textStyle: { color: '#8FA3BF', fontSize: 9 }, inRange: { color: ['#FF647C', '#1E293B', '#21D6A3'] } },
      series: [{ type: 'heatmap', data, label: { show: true, fontSize: 9, color: '#E6EDF7', formatter: (p: any) => p.data[2] == null ? '—' : `${Number(p.data[2]).toFixed(1)}%` }, itemStyle: { borderColor: '#0A1220', borderWidth: 1 } }],
    } as EChartsCoreOption;
  }, [heat]);

  const breadthRows = breadth.rows;

  return (
    <div className="space-y-4">
      <Panel>
        <SectionHeader title="Sector Rotation Quadrant" subtitle="RS vs rata-rata 11 sektor (proxy benchmark) × momentum periode terpilih." meta={[`Periode ${period}`, `Benchmark avg ${quadrant.benchmarkReturn}%`]} actions={
          <div className="flex gap-1.5">{PERIODS.map((p) => <button key={p} type="button" onClick={() => setPeriod(p)} className={`px-2 py-1 rounded border text-[10px] font-mono ${period === p ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>{p}</button>)}</div>
        } />
        <div className="p-3">
          <EChartBox option={quadrantOption} height={360} exportFilename="sector-rotation-quadrant" allowSvgExport onChartClick={(p: any) => { const n = p?.data?.raw?.nameId; if (n) onSelectSector(n); }} />
          <div className="flex flex-wrap gap-2 mt-2 text-[10px]">{Object.entries(QUAD_COLORS).map(([k, c]) => <span key={k} style={{ color: c }}>■ {k}</span>)}<span className="text-[var(--wt-muted)]">· Ukuran = market cap · Label = kode sektor</span></div>
          <div className="text-[9px] text-[var(--wt-muted)] mt-1">{quadrant.methodology}</div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <Panel>
            <SectionHeader title="Sector Leadership Bump Chart" subtitle="Ranking relatif 11 sektor IDX-IC (1 = return tertinggi)." meta={['Periode: 1Y → 3M → 1M']} />
            <div className="p-3">
              <EChartBox option={bumpOption} height={360} exportFilename="sector-leadership-bump" allowSvgExport onChartClick={(p: any) => { const name = p?.seriesName; const row = leadership.rows.find((r) => r.code === name); if (row) onSelectSector(row.nameId); }} />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {leadership.rows.filter((r) => r.tag === 'EMERGING_LEADER' || r.tag === 'PERSISTENT_LEADER' || r.tag === 'DETERIORATING').slice(0, 8).map((r) => (
                  <StatusTextBadge key={r.code} label={`${r.code}: ${r.tag.replace(/_/g, ' ')}`} tone={r.tag === 'DETERIORATING' ? 'negative' : r.tag === 'EMERGING_LEADER' ? 'info' : 'positive'} />
                ))}
              </div>
              <div className="text-[9px] text-[var(--wt-muted)] mt-1">{leadership.methodology}</div>
            </div>
          </Panel>
        </div>
        <div className="xl:col-span-5">
          <Panel>
            <SectionHeader title={seasonMode === 'ACTUAL' ? 'Sector Period Return Heatmap (Aktual)' : 'Sector Seasonal Heatmap (SIMULATED DEMO)'} subtitle={seasonMode === 'ACTUAL' ? 'Return aktual per periode tersedia.' : 'Demo musiman bulanan ? BUKAN histori pasar aktual.'} actions={
              <div className="flex gap-1.5">{(['ACTUAL','SIMULATED'] as const).map((m) => <button key={m} type="button" onClick={() => setSeasonMode(m)} className={`px-2 py-1 rounded border text-[10px] font-mono ${seasonMode===m ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>{m==='ACTUAL'?'Aktual':'Simulated Demo'}</button>)}</div>
            } />
            <div className="p-3">
              <EChartBox option={heatOption} height={360} exportFilename="sector-period-heatmap" allowSvgExport />
              {seasonMode === 'SIMULATED' && (
                <div className="mt-2 overflow-auto max-h-28">
                  <table className="w-full text-[9px]"><thead><tr className="text-[var(--wt-muted)]"><th className="text-left p-1">Sektor</th><th className="text-right p-1">Median</th><th className="text-right p-1">Mean</th><th className="text-right p-1">Dispersion</th><th className="text-right p-1">Sample</th><th className="text-right p-1">Missing</th></tr></thead>
                    <tbody>{heatSim.stats.slice(0,6).map((st) => <tr key={st.nameId} className="border-t border-[var(--wt-border)]"><td className="p-1 text-[var(--wt-text)]">{st.nameId}</td><td className="p-1 text-right font-mono">{st.median}%</td><td className="p-1 text-right font-mono">{st.mean}%</td><td className="p-1 text-right font-mono">{st.dispersion}</td><td className="p-1 text-right font-mono">{st.sampleCount}</td><td className="p-1 text-right font-mono">{st.missingMonths}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
              <div className="text-[9px] text-[var(--wt-muted)] mt-1">{heat.methodology}</div>
              <div className="mt-2 rounded border border-[rgba(255,189,89,0.25)] bg-[rgba(255,189,89,0.06)] px-2 py-1.5 text-[9px] text-[var(--wt-text)]">
                {seasonMode === 'SIMULATED'
                  ? <><b>SIMULATED DEMO DATA</b> ? bukan histori pasar aktual. Angka musiman dihasilkan AI/heuristik logis untuk melengkapi tampilan saat data historis bulanan belum tersedia. Tidak prediktif.</>
                  : <>Mode Aktual menampilkan return snapshot nyata. Mode "Simulated Demo" tersedia untuk ilustrasi musiman (berlabel jelas) saat histori bulanan riil belum tersimpan.</>}
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Panel>
        <SectionHeader title="Sector Breadth Decomposition" subtitle="Partisipasi harian dan divergensi equal-weight vs cap-weight." meta={[`${breadthRows.length} sektor`]} />
        <div className="p-3 overflow-auto">
          <table className="w-full text-[11px] min-w-[860px]">
            <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Sektor</th><th className="text-right p-2">Naik</th><th className="text-right p-2">Turun</th><th className="text-right p-2">Flat</th><th className="text-right p-2">Avg Return (EW)</th><th className="text-right p-2">Return (Cap-W)</th><th className="text-right p-2">Divergensi (pp)</th><th className="text-right p-2">Cakupan</th></tr></thead>
            <tbody>
              {breadthRows.map((r) => (
                <tr key={r.code} className={`border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)] ${selectedSector === r.nameId ? 'bg-[var(--wt-blue-soft)]' : ''}`} onClick={() => onSelectSector(r.nameId)}>
                  <td className="p-2 font-medium text-[var(--wt-text)]">{r.nameId} <span className="text-[var(--wt-muted)] font-mono">{r.code}</span></td>
                  <td className="p-2 text-right font-mono text-[#21D6A3]">{r.advancing}</td>
                  <td className="p-2 text-right font-mono text-[#FF647C]">{r.declining}</td>
                  <td className="p-2 text-right font-mono text-[var(--wt-muted)]">{r.unchanged}</td>
                  <td className="p-2 text-right font-mono" style={{ color: (r.avgReturn ?? 0) >= 0 ? '#21D6A3' : '#FF647C' }}>{r.avgReturn != null ? formatPct(r.avgReturn) : '—'}</td>
                  <td className="p-2 text-right font-mono" style={{ color: (r.mcapWeightedReturn ?? 0) >= 0 ? '#21D6A3' : '#FF647C' }}>{r.mcapWeightedReturn != null ? formatPct(r.mcapWeightedReturn) : '—'}</td>
                  <td className="p-2 text-right font-mono" style={{ color: Math.abs(r.divergencePp ?? 0) > 0.5 ? '#FFBD59' : 'var(--wt-muted)' }}>{r.divergencePp != null ? `${r.divergencePp > 0 ? '+' : ''}${r.divergencePp.toFixed(3)}pp` : '—'}</td>
                  <td className="p-2 text-right font-mono text-[var(--wt-muted)]">{r.coveragePct}% ({r.total})</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-[9px] text-[var(--wt-muted)] mt-2">{breadth.methodology}</div>
        </div>
      </Panel>

      <Panel>
        <SectionHeader title="Portfolio Sector Overlay" subtitle="Eksposur portofolio aktif vs bobot pasar sektor dan kepemimpinan relatif." meta={[holdings.length ? `${holdings.length} holding` : 'Tidak ada holding aktif']} />
        <div className="p-3 overflow-auto">
          {holdings.length === 0 ? <div className="text-[11px] text-[var(--wt-muted)]">Portofolio aktif tidak memiliki holding — overlay eksposur menampilkan bobot pasar saja (mismatch portofolio: NO_PORTFOLIO).</div> : null}
          <table className="w-full text-[11px] min-w-[760px] mt-1">
            <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Sektor</th><th className="text-right p-2">Bobot Portofolio</th><th className="text-right p-2">Bobot Pasar</th><th className="text-right p-2">Return 1M</th><th className="text-right p-2">Relatif vs Avg (pp)</th><th className="text-left p-2">Mismatch</th></tr></thead>
            <tbody>
              {overlay.rows.map((r) => (
                <tr key={r.nameId} className="border-b border-[var(--wt-border)]">
                  <td className="p-2 text-[var(--wt-text)]">{r.nameId}</td>
                  <td className="p-2 text-right font-mono">{r.portfolioWeightPct.toFixed(1)}%</td>
                  <td className="p-2 text-right font-mono text-[var(--wt-muted)]">{r.marketWeightPct.toFixed(1)}%</td>
                  <td className="p-2 text-right font-mono" style={{ color: (r.sectorReturn1MPct ?? 0) >= 0 ? '#21D6A3' : '#FF647C' }}>{r.sectorReturn1MPct != null ? formatPct(r.sectorReturn1MPct) : '—'}</td>
                  <td className="p-2 text-right font-mono" style={{ color: (r.relativePerformancePp ?? 0) >= 0 ? '#21D6A3' : '#FF647C' }}>{r.relativePerformancePp != null ? `${r.relativePerformancePp > 0 ? '+' : ''}${r.relativePerformancePp.toFixed(2)}pp` : '—'}</td>
                  <td className="p-2"><StatusTextBadge label={r.mismatchFlag.replace(/_/g, ' ')} tone={r.mismatchFlag === 'OVERWEIGHT_LAGGARD' ? 'negative' : r.mismatchFlag === 'UNDERWEIGHT_LEADER' ? 'warning' : r.mismatchFlag === 'OVERWEIGHT_LEADER' ? 'positive' : 'neutral'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-[9px] text-[var(--wt-muted)] mt-2">{overlay.methodology}</div>
        </div>
      </Panel>
    </div>
  );
}
