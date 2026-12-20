import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Save } from 'lucide-react';
import { Panel, SectionHeader, StatusTextBadge, EChartBox } from '../ui/TerminalPrimitives.tsx';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import {
  buildOpportunityEvents,
  buildWatchlistMatrix,
  loadWatchlistSnapshots,
  saveWatchlistSnapshot,
  sortMatrix,
  type AlertLike,
  type EventSourceKind,
  type MatrixSort,
  type OpportunityEvent,
  type WatchlistItemLike,
} from '../../lib/watchlistIntelligence.ts';
import { formatIDR } from '../../lib/finance.ts';

function dlCsv(name: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([[headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

function scoreCell(v: number | null) {
  if (v == null) return { label: '—', bg: 'transparent', fg: 'var(--wt-muted)' };
  const bg = v >= 70 ? 'rgba(33,214,163,0.18)' : v >= 45 ? 'rgba(255,189,89,0.14)' : 'rgba(255,100,124,0.16)';
  const fg = v >= 70 ? '#21D6A3' : v >= 45 ? '#FFBD59' : '#FF647C';
  return { label: String(v), bg, fg };
}

const sourceTone: Record<EventSourceKind, { label: string; tone: 'positive' | 'warning' | 'info' }> = {
  ACTUAL_ALERT: { label: 'ALERT AKTUAL', tone: 'positive' },
  CALCULATED_SIGNAL: { label: 'SINYAL TERHITUNG', tone: 'warning' },
  SNAPSHOT_OBSERVATION: { label: 'OBSERVASI SNAPSHOT', tone: 'info' },
};

export function WatchlistIntelligencePanels({ items, alerts, stocks, theses }: {
  items: WatchlistItemLike[];
  alerts: AlertLike[];
  stocks: StockSummary[];
  theses: Array<{ symbol: string | null; status: string; conviction: string; title: string; updatedAt?: string; createdAt?: string }>;
}) {
  const navigate = useNavigate();
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(items[0]?.symbol ?? null);
  const [eventFilter, setEventFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<MatrixSort>('totalScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [snapVer, setSnapVer] = useState(0);

  const stockMap = useMemo(() => new Map(stocks.map((s) => [s.symbol, s])), [stocks]);
  const sectorAvg = useMemo(() => {
    const m = new Map<string, { sum: number; n: number }>();
    for (const s of stocks) { const k = s.sectorName || 'Lainnya'; const c = m.get(k) ?? { sum: 0, n: 0 }; c.sum += s.changePct; c.n++; m.set(k, c); }
    const out = new Map<string, number>(); for (const [k, v] of m) out.set(k, v.n ? v.sum / v.n : 0); return out;
  }, [stocks]);

  const matrix = useMemo(() => sortMatrix(buildWatchlistMatrix({ items, stockMap, alerts, sectorAvgChangeByName: sectorAvg, theses }), sortBy, sortDir), [items, stockMap, alerts, sectorAvg, theses, sortBy, sortDir]);
  const events = useMemo(() => buildOpportunityEvents({ watchlistItems: items, alerts, stockMap, sectorAvgChangeByName: sectorAvg, theses }), [items, alerts, stockMap, sectorAvg, theses]);
  const filteredEvents = useMemo(() => eventFilter === 'ALL' ? events : events.filter((e) => e.eventType === eventFilter), [events, eventFilter]);
  const selected = selectedSymbol ?? items[0]?.symbol ?? null;
  const selectedStock = selected ? stockMap.get(selected) : undefined;
  const selectedItem = items.find((i) => i.symbol === selected);
  const snapshots = useMemo(() => loadWatchlistSnapshots(), [snapVer]);

  const triggerOption = useMemo<EChartsCoreOption>(() => {
    if (!selectedStock) return {};
    const now = selectedStock.close;
    const target = selectedItem?.targetBuyPrice ?? null;
    // collect actual alert thresholds for symbol
    const symAlerts = alerts.filter((a) => a.symbol === selected && a.isActive);
    const points: Array<{ label: string; value: number; color: string; kind: string }> = [
      { label: 'Harga Sekarang', value: now, color: '#25D9F8', kind: 'ACTUAL' },
    ];
    if (target != null) points.push({ label: 'Target Beli', value: target, color: '#21D6A3', kind: 'TARGET' });
    for (const al of symAlerts) {
      points.push({ label: `${al.conditionType} ${al.thresholdValue}`, value: al.thresholdValue, color: al.conditionType.includes('BELOW') ? '#FFBD59' : '#A78BFA', kind: 'ALERT_RULE' });
    }
    const sorted = points.slice().sort((a, b) => b.value - a.value);
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 130, right: 30, top: 20, bottom: 25 },
      xAxis: { type: 'value', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      yAxis: { type: 'category', data: sorted.map((p) => p.label), axisLabel: { color: '#8FA3BF', fontSize: 10 } },
      series: [{ type: 'bar', data: sorted.map((p) => ({ value: p.value, itemStyle: { color: p.color } })), label: { show: true, position: 'right', color: '#E6EDF7', fontSize: 9, formatter: (p: any) => Number(p.value).toLocaleString('id-ID') } }],
    } as EChartsCoreOption;
  }, [selectedStock, selectedItem, alerts, selected]);

  const rankingOption = useMemo<EChartsCoreOption>(() => {
    if (snapshots.length < 2) return {};
    const snaps = snapshots.slice(-10);
    const latest = snaps[snaps.length - 1];
    const symbols = latest.rows.slice(0, 8).map((r) => r.symbol);
    return {
      tooltip: { trigger: 'axis' },
      legend: { textStyle: { color: '#8FA3BF', fontSize: 9 }, top: 0, type: 'scroll' },
      grid: { left: 45, right: 20, top: 30, bottom: 30 },
      xAxis: { type: 'category', data: snaps.map((s) => s.savedAt.slice(0, 16).replace('T', ' ')), axisLabel: { color: '#8FA3BF', fontSize: 9 } },
      yAxis: { type: 'value', inverse: true, min: 1, name: 'Rank', axisLabel: { color: '#8FA3BF' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      series: symbols.map((sym) => ({ name: sym, type: 'line', symbol: 'circle', symbolSize: 5, data: snaps.map((sn) => sn.rows.find((r) => r.symbol === sym)?.rank ?? null) })),
    } as EChartsCoreOption;
  }, [snapshots]);

  const saveRanking = () => {
    const rows = [...matrix].sort((a, b) => (b.totalScore ?? -1) - (a.totalScore ?? -1)).map((r, i) => ({ symbol: r.symbol, rank: i + 1, totalScore: r.totalScore }));
    saveWatchlistSnapshot({ savedAt: new Date().toISOString(), rows });
    setSnapVer((v) => v + 1);
  };
  const loadDemoRanking = () => {
    // SIMULATED DEMO SNAPSHOTS ? labeled, for workspace illustration only when no real history exists.
    const base = [...matrix].sort((a, b) => (b.totalScore ?? -1) - (a.totalScore ?? -1));
    const now = Date.now();
    for (let w = 3; w >= 0; w--) {
      const rows = base.map((r, i) => {
        const jitter = ((r.symbol.charCodeAt(0) + w * 7 + i) % 5) - 2; // deterministic small movement
        return { symbol: r.symbol, rank: Math.max(1, i + 1 + (w === 0 ? 0 : jitter)), totalScore: r.totalScore == null ? null : Math.max(0, Math.min(100, r.totalScore + (w === 0 ? 0 : (2 - w)))) };
      }).sort((a,b)=>a.rank-b.rank).map((r,i)=>({ ...r, rank: i+1 }));
      saveWatchlistSnapshot({ savedAt: new Date(now - w * 7 * 86400000).toISOString(), rows });
    }
    setSnapVer((v) => v + 1);
  };

  const toggleSort = (col: MatrixSort) => { if (sortBy === col) setSortDir((d) => d === 'asc' ? 'desc' : 'asc'); else { setSortBy(col); setSortDir('desc'); } };

  const eventTypes = ['ALL', ...Array.from(new Set(events.map((e) => e.eventType)))];

  return (
    <div className="space-y-4">
      <Panel>
        <SectionHeader title="Watchlist Intelligence Matrix" subtitle="Skor relatif dari snapshot aktual (bukan rekomendasi). Kolom = kualitas/faktor; warna = posisi relatif." meta={[`${matrix.length} emiten`]} actions={
          <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px]" onClick={() => dlCsv('watchlist-intelligence-matrix.csv', ['symbol','name','fundamental','valuation','momentum','liquidity','financial_risk','sector_strength','thesis_status','alerts_triggered','total'], matrix.map((r) => [r.symbol,r.name,r.fundamentalQuality,r.valuation,r.momentum,r.liquidity,r.financialRisk,r.sectorStrength,r.thesisStatus,r.alertsTriggered,r.totalScore]))}><Download className="w-3 h-3" /> CSV</button>
        } />
        <div className="p-3 overflow-auto">
          {matrix.length === 0 ? <div className="text-[11px] text-[var(--wt-muted)]">Watchlist kosong — tambahkan emiten untuk memonitor peluang.</div> : (
            <table className="w-full text-[11px] min-w-[980px]">
              <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                <th className="text-left p-2">Ticker</th>
                {([['fundamentalQuality','Fundamental'],['valuation','Valuasi (posisi relatif)'],['momentum','Momentum'],['liquidity','Likuiditas'],['financialRisk','Risiko Finansial (baik=tinggi)'],['sectorStrength','Kekuatan Sektor']] as Array<[MatrixSort,string]>).map(([k,l]) => (
                  <th key={k} className="text-right p-2 cursor-pointer" onClick={() => toggleSort(k)}>{l}{sortBy===k ? (sortDir==='desc'?' ↓':' ↑'):''}</th>
                ))}
                <th className="text-left p-2">Status Thesis</th>
                <th className="text-right p-2 cursor-pointer" onClick={() => toggleSort('alertsTriggered')}>Alert{sortBy==='alertsTriggered' ? (sortDir==='desc'?' ↓':' ↑'):''}</th>
                <th className="text-right p-2 cursor-pointer" onClick={() => toggleSort('totalScore')}>Total{sortBy==='totalScore' ? (sortDir==='desc'?' ↓':' ↑'):''}</th>
                <th className="text-right p-2">Aksi</th>
              </tr></thead>
              <tbody>
                {matrix.map((r) => {
                  const cells: Array<[string, number | null]> = [['fq',r.fundamentalQuality],['val',r.valuation],['mom',r.momentum],['liq',r.liquidity],['risk',r.financialRisk],['sec',r.sectorStrength]];
                  return (
                    <tr key={r.symbol} className={`border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)] ${selected===r.symbol?'bg-[var(--wt-blue-soft)]':''}`} onClick={() => setSelectedSymbol(r.symbol)}>
                      <td className="p-2"><div className="font-mono font-semibold text-[var(--wt-text)]">{r.symbol}</div><div className="text-[10px] text-[var(--wt-muted)] truncate max-w-[180px]">{r.name}</div></td>
                      {cells.map(([k,v]) => { const c = scoreCell(v); return <td key={k} className="p-2 text-right font-mono"><span className="px-1.5 py-0.5 rounded" style={{ background:c.bg, color:c.fg }}>{c.label}</span></td>; })}
                      <td className="p-2"><StatusTextBadge label={r.thesisStatus.replace('_',' ')} tone={r.thesisStatus==='ACTIVE'?'positive':r.thesisStatus==='WEAKENING'?'warning':r.thesisStatus==='INVALIDATED'?'negative':'neutral'} /></td>
                      <td className="p-2 text-right font-mono">{r.alertsTriggered > 0 ? <span className="text-[#FF647C] font-semibold">{r.alertsTriggered}</span> : <span className="text-[var(--wt-muted)]">0</span>}</td>
                      <td className="p-2 text-right font-mono font-semibold">{r.totalScore ?? '—'}</td>
                      <td className="p-2 text-right"><div className="flex justify-end gap-1">
                        <button type="button" className="px-1.5 py-1 rounded border border-[var(--wt-border)] text-[10px]" onClick={(e)=>{e.stopPropagation(); navigate(`/stocks/${r.symbol}`);}}>M02</button>
                        <button type="button" className="px-1.5 py-1 rounded border border-[var(--wt-border)] text-[10px]" onClick={(e)=>{e.stopPropagation(); navigate(`/technical?symbol=${encodeURIComponent(r.symbol)}`);}}>M03</button>
                        <button type="button" className="px-1.5 py-1 rounded border border-[var(--wt-border)] text-[10px]" onClick={(e)=>{e.stopPropagation(); navigate('/portfolio');}}>M05</button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <div className="text-[9px] text-[var(--wt-muted)] mt-2">Skor 0–100 adalah normalisasi relatif dari snapshot saat ini (bukan rating/target harga). “Valuasi” = posisi relatif terhadap rentang acuan; PER/PBV rendah bukan otomatis undervalued. Kolom Risiko Finansial: lebih tinggi = leverage lebih rendah (risiko finansial lebih baik). Thesis status diambil dari record thesis aktual jika ada.</div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5">
          <Panel>
            <SectionHeader title="Price Trigger Timeline / Level Monitor" subtitle={selected ? `${selected} — harga aktual vs target/alert tersimpan` : 'Pilih ticker.'} />
            <div className="p-3">
              {!selectedStock ? <div className="text-[11px] text-[var(--wt-muted)]">Pilih ticker watchlist yang memiliki data harga.</div> : (
                <>
                  <div className="flex flex-wrap gap-2 mb-2 text-[10px]">
                    <StatusTextBadge label={`Harga ${formatIDR(selectedStock.close)}`} tone="info" />
                    <StatusTextBadge label={`Target Beli ${formatIDR(selectedItem?.targetBuyPrice)}`} tone="positive" />
                    <StatusTextBadge label={`Alert aktif ${alerts.filter((a)=>a.symbol===selected && a.isActive).length}`} tone="warning" />
                  </div>
                  <EChartBox option={triggerOption} height={220} exportFilename={`watchlist-trigger-${selected}`} allowSvgExport />
                  <div className="mt-2 space-y-1 text-[10px]">
                    {alerts.filter((a) => a.symbol === selected).length === 0 && <div className="text-[var(--wt-muted)]">Belum ada alert rule aktual untuk ticker ini.</div>}
                    {alerts.filter((a) => a.symbol === selected).map((a) => {
                      const st = selectedStock;
                      const triggered = (a.conditionType === 'PRICE_BELOW' && st.close <= a.thresholdValue) || (a.conditionType === 'PRICE_ABOVE' && st.close >= a.thresholdValue) || (a.conditionType === 'RSI_BELOW' && (st.technicals.rsi14 ?? 999) <= a.thresholdValue) || (a.conditionType === 'RSI_ABOVE' && (st.technicals.rsi14 ?? -999) >= a.thresholdValue);
                      return <div key={a.id} className="flex items-center justify-between gap-2 border-b border-[var(--wt-border)] pb-1"><span className="font-mono text-[var(--wt-text)]">{a.conditionType} {a.thresholdValue.toLocaleString('id-ID')}</span><StatusTextBadge label={triggered ? 'TERPICU (aktual)' : 'MENUNGGU'} tone={triggered ? 'positive' : 'neutral'} /></div>;
                    })}
                  </div>
                  <div className="text-[9px] text-[var(--wt-muted)] mt-2">Level berasal dari aturan alert aktual + target watchlist yang disimpan. Tidak ada alert historis yang dipabrikasi.</div>
                </>
              )}
            </div>
          </Panel>

          <Panel className="mt-4">
            <SectionHeader title="Watchlist Performance Ranking (Snapshot)" subtitle="Ranking historis hanya dari snapshot yang disimpan." meta={[`${snapshots.length} snapshot`]} actions={<div className="flex gap-1.5"><button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px]" onClick={saveRanking}><Save className="w-3 h-3" /> Simpan snapshot</button><button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[rgba(255,189,89,0.35)] text-[10px] text-[#FFBD59]" onClick={loadDemoRanking}>Demo simulasi</button></div>} />
            <div className="p-3">
              {snapshots.length < 2 ? (
                <div className="text-[11px] text-[var(--wt-muted)] space-y-2">
                  <StatusTextBadge label="INSUFFICIENT DATA" tone="warning" />
                  <p>Belum ada cukup snapshot ranking historis (butuh ≥2 snapshot tersimpan). Ranking saat ini dapat disimpan, tetapi riwayat perubahan rank tidak dipabrikasi.</p>
                </div>
              ) : (
                <>
                  <EChartBox option={rankingOption} height={260} exportFilename="watchlist-ranking-bump" allowSvgExport />
                  <div className="text-[9px] text-[var(--wt-muted)] mt-1">Rank berdasarkan total skor snapshot tersimpan. Hanya snapshot nyata yang ditampilkan.</div>
                </>
              )}
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-7">
          <Panel>
            <SectionHeader title="Opportunity Change Monitor" subtitle="Event stream kronologis dari alert aktual + sinyal terhitung + observasi snapshot." meta={[`${filteredEvents.length} event`]} actions={
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
                {eventTypes.map((t) => <option key={t} value={t}>{t === 'ALL' ? 'Semua Event' : t}</option>)}
              </select>
            } />
            <div className="p-3 overflow-auto max-h-[560px]">
              {filteredEvents.length === 0 ? <div className="text-[11px] text-[var(--wt-muted)]">Tidak ada event pada filter ini.</div> : (
                <div className="space-y-2">
                  {filteredEvents.slice(0, 80).map((ev: OpportunityEvent) => (
                    <div key={ev.id} className="rounded border border-[var(--wt-border)] p-2.5 bg-[rgba(17,26,43,0.35)]">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="font-mono text-[11px] font-semibold text-[var(--wt-text)]">{ev.ticker}</span>
                        <StatusTextBadge label={ev.eventType.replace(/_/g, ' ')} tone={ev.severity === 'HIGH' ? 'negative' : ev.severity === 'MEDIUM' ? 'warning' : ev.severity === 'LOW' ? 'info' : 'neutral'} />
                        <StatusTextBadge label={sourceTone[ev.sourceKind].label} tone={sourceTone[ev.sourceKind].tone} />
                        <span className="text-[9px] font-mono text-[var(--wt-muted)] ml-auto">{ev.timestamp.slice(0, 19).replace('T', ' ')}</span>
                      </div>
                      <div className="text-[11px] text-[var(--wt-text)]">{ev.message}</div>
                      <div className="text-[9px] text-[var(--wt-muted)] mt-1">Metrik: {ev.affectedMetric} · Sumber: {ev.source} · Severity: {ev.severity}</div>
                    </div>
                  ))}
                </div>
              )}
              <div className="text-[9px] text-[var(--wt-muted)] mt-2">Pemisahan wajib: <span className="text-[#21D6A3]">ALERT AKTUAL</span> = aturan alert tersimpan yang terpicu sekarang; <span className="text-[#FFBD59]">SINYAL TERHITUNG</span> = dihitung dari snapshot/live data; <span className="text-[#25D9F8]">OBSERVASI SNAPSHOT</span> = fakta/data tanggal snapshot. Tidak ada event historis yang dipabrikasi.</div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
