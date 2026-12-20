import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Save } from 'lucide-react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { Panel, SectionHeader, StatusTextBadge, EChartBox } from '../ui/TerminalPrimitives.tsx';
import { FinancialWaterfall } from '../charts/index.ts';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import {
  PARALLEL_DIMS,
  buildCoverageMatrix,
  buildParallelCoordinates,
  explainStockScore,
  fieldLabel,
  loadRankingSnapshots,
  saveRankingSnapshot,
  type ScreenerRule,
} from '../../lib/screenerIntelligence.ts';

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([[headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

export function ScreenerIntelligencePanels({ stocks, allFiltered, rules, logic, selectedSymbol, onSelectSymbol }: {
  stocks: StockSummary[]; // filtered/screened result set
  allFiltered: StockSummary[]; // same as stocks (alias for clarity)
  rules: ScreenerRule[];
  logic: 'AND' | 'OR';
  selectedSymbol: string | null;
  onSelectSymbol: (s: string) => void;
}) {
  const navigate = useNavigate();
  const [snapshotVersion, setSnapshotVersion] = useState(0);

  const parallel = useMemo(() => buildParallelCoordinates(stocks.slice(0, 120)), [stocks]);
  const coverage = useMemo(() => buildCoverageMatrix({ stocks: stocks.slice(0, 60), rules, logic }), [stocks, rules, logic]);
  const selected = useMemo(() => stocks.find((s) => s.symbol === selectedSymbol) ?? stocks[0] ?? null, [stocks, selectedSymbol]);
  const explanation = useMemo(() => (selected ? explainStockScore({ stock: selected, rules, logic }) : null), [selected, rules, logic]);
  const snapshots = useMemo(() => loadRankingSnapshots(), [snapshotVersion]);

  const parallelOption = useMemo<EChartsCoreOption>(() => {
    const axis = PARALLEL_DIMS.map((d, i) => ({
      dim: i, name: d.label,
      min: parallel.dimStats[i]?.min ?? 0,
      max: parallel.dimStats[i]?.max ?? 1,
      nameTextStyle: { color: '#8FA3BF', fontSize: 9 },
      axisLabel: { color: '#8FA3BF', fontSize: 8 },
    }));
    return {
      tooltip: { trigger: 'item', formatter: (p: any) => {
        const raw = p?.data?.raw; if (!raw) return '';
        return `<b>${raw.symbol}</b> — ${raw.name}<br/>Sektor: ${raw.sectorName}<br/>${PARALLEL_DIMS.map((d, i) => `${d.label}: ${raw.values[i] == null ? 'MISSING' : Number(raw.values[i]).toFixed(2)}`).join('<br/>')}`;
      }},
      parallelAxis: axis,
      parallel: { left: 50, right: 40, top: 40, bottom: 30, parallelAxisDefault: { type: 'value', nameLocation: 'end', nameGap: 10, splitLine: { show: false }, axisLine: { lineStyle: { color: '#22304F' } } } },
      series: [{ type: 'parallel', lineStyle: { width: 1.2, opacity: 0.45, color: '#25D9F8' }, data: parallel.points.filter((p) => p.values.some((v) => v != null)).map((p) => ({ value: p.values.map((v) => v ?? undefined), raw: p })) }],
    } as EChartsCoreOption;
  }, [parallel]);

  const coverageOption = useMemo<EChartsCoreOption>(() => {
    const rowLabels = coverage.rows.map((r) => r.symbol);
    const colLabels = rules.map((r) => `${fieldLabel(r.field)} ${r.op} ${r.value}`);
    const stateValue = (s: string) => s === 'PASS' ? 2 : s === 'FAIL' ? 0 : 1; // 1 = NOT_AVAILABLE
    const data: any[] = [];
    coverage.rows.forEach((row, yi) => row.cells.forEach((cell, xi) => data.push([xi, yi, stateValue(cell.state), cell.state, cell.value])));
    return {
      tooltip: { formatter: (p: any) => {
        const d = p?.data; if (!d) return '';
        return `<b>${rowLabels[d[1]]}</b><br/>${colLabels[d[0]]}<br/>Status: ${d[3]}<br/>Nilai: ${d[4] == null ? 'MISSING' : Number(d[4]).toFixed(2)}`;
      }},
      grid: { left: 70, right: 20, top: 30, bottom: 70 },
      xAxis: { type: 'category', data: colLabels, axisLabel: { color: '#8FA3BF', fontSize: 9, rotate: 28, interval: 0 }, splitArea: { show: false } },
      yAxis: { type: 'category', data: rowLabels, axisLabel: { color: '#8FA3BF', fontSize: 9, fontFamily: 'JetBrains Mono' }, splitArea: { show: false } },
      visualMap: { min: 0, max: 2, show: false, type: 'piecewise', pieces: [{ value: 2, color: '#21D6A3' }, { value: 0, color: '#FF647C' }, { value: 1, color: '#FFBD59' }] },
      series: [{ type: 'heatmap', data, label: { show: data.length <= 180, fontSize: 8, color: '#081018', formatter: (p: any) => p.data[3] === 'PASS' ? 'PASS' : p.data[3] === 'FAIL' ? 'FAIL' : 'N/A' }, itemStyle: { borderColor: '#0A1220', borderWidth: 1 } }],
    } as EChartsCoreOption;
  }, [coverage, rules]);

  const waterfallSteps = useMemo(() => {
    if (!explanation) return [];
    const steps: Array<{ label: string; value: number; kind: 'start' | 'delta' | 'total'; meta?: string }> = [{ label: 'Baseline', value: 0, kind: 'start' }];
    for (const c of explanation.contributions) {
      if (c.contribution == null) {
        steps.push({ label: c.label, value: 0, kind: 'delta', meta: 'MISSING (0 kontribusi)' });
      } else {
        steps.push({ label: c.label, value: Math.round(c.contribution * 1000) / 10, kind: 'delta', meta: `${c.status} · nilai ${c.value?.toFixed?.(2) ?? '—'} ${c.op} ${c.threshold}` });
      }
    }
    steps.push({ label: 'Skor Akhir', value: explanation.finalScore ?? 0, kind: 'total', meta: `Coverage ${explanation.coveragePct}%` });
    return steps;
  }, [explanation]);

  const handleSaveSnapshot = () => {
    const configHash = JSON.stringify({ logic, rules: rules.map((r) => [r.field, r.op, r.value]) });
    const rows = stocks.map((s, i) => {
      const ex = explainStockScore({ stock: s, rules, logic });
      return { symbol: s.symbol, rank: i + 1, score: ex.finalScore };
    });
    saveRankingSnapshot({ savedAt: new Date().toISOString(), label: `Snapshot ${new Date().toLocaleString('id-ID')}`, configHash, rows: rows.slice(0, 50) });
    setSnapshotVersion((v) => v + 1);
  };
  const handleLoadDemoSnapshots = () => {
    // SIMULATED DEMO SNAPSHOTS ? labeled, for workspace illustration only.
    const configHash = JSON.stringify({ logic, rules: rules.map((r) => [r.field, r.op, r.value]) });
    const base = stocks.map((s, i) => { const ex = explainStockScore({ stock: s, rules, logic }); return { symbol: s.symbol, rank: i + 1, score: ex.finalScore }; }).slice(0, 20);
    const now = Date.now();
    for (let w = 3; w >= 0; w--) {
      const rows = base.map((r, i) => { const jitter = ((r.symbol.charCodeAt(0) + w * 5 + i) % 5) - 2; return { ...r, rank: Math.max(1, i + 1 + (w === 0 ? 0 : jitter)), score: r.score == null ? null : Math.max(0, Math.min(100, r.score + (w === 0 ? 0 : (2 - w)))) }; }).sort((a,b)=>a.rank-b.rank).map((r,i)=>({ ...r, rank: i+1 }));
      saveRankingSnapshot({ savedAt: new Date(now - w * 7 * 86400000).toISOString(), label: `DEMO SIMULATED ${w}w ago`, configHash, rows });
    }
    setSnapshotVersion((v) => v + 1);
  };

  const bumpOption = useMemo<EChartsCoreOption>(() => {
    const snaps = snapshots.slice(-8);
    if (snaps.length < 2) return {};
    // show top 10 symbols from latest snapshot
    const latest = snaps[snaps.length - 1];
    const topSymbols = latest.rows.slice(0, 10).map((r) => r.symbol);
    const x = snaps.map((s) => s.savedAt.slice(0, 16).replace('T', ' '));
    return {
      tooltip: { trigger: 'axis' },
      legend: { textStyle: { color: '#8FA3BF', fontSize: 9 }, top: 0, type: 'scroll' },
      grid: { left: 45, right: 20, top: 30, bottom: 35 },
      xAxis: { type: 'category', data: x, axisLabel: { color: '#8FA3BF', fontSize: 9 } },
      yAxis: { type: 'value', inverse: true, min: 1, name: 'Rank', axisLabel: { color: '#8FA3BF' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      series: topSymbols.map((sym, idx) => ({
        name: sym, type: 'line', smooth: false, symbol: 'circle', symbolSize: 6,
        data: snaps.map((snap) => snap.rows.find((r) => r.symbol === sym)?.rank ?? null),
        lineStyle: { width: 1.6 },
      })),
    } as EChartsCoreOption;
  }, [snapshots]);

  return (
    <div className="space-y-4">
      <Panel>
        <SectionHeader title="Parallel Coordinates — Multi-Factor Profile" meta={[`${Math.min(stocks.length, 120)} emiten ditampilkan`, 'Brush/filter visual (drag pada sumbu)']} />
        <div className="p-3">
          {stocks.length === 0 ? <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — tidak ada hasil screener.</div> : (
            <EChartBox option={parallelOption} height={340} exportFilename="screener-parallel-coordinates" allowSvgExport />
          )}
          <div className="text-[9px] text-[var(--wt-muted)] mt-1">Sumbu memakai nilai aktual (unit asli). Missing value tidak diplot pada sumbu terkait. Gunakan brush ECharts pada sumbu untuk inspeksi rentang; filter rule engine tetap sumber kebenaran hasil.</div>
        </div>
      </Panel>

      <Panel>
        <SectionHeader title="Screening Coverage Matrix" meta={[`PASS ${coverage.summary.pass}`, `FAIL/Incomplete ${coverage.summary.fail}`, `Ada NA ${coverage.summary.na}`]} actions={
          <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px]" onClick={() => downloadCsv('screener-coverage-matrix.csv', ['symbol', 'name', 'sector', ...rules.map((r) => `${fieldLabel(r.field)} ${r.op} ${r.value}`)], coverage.rows.map((r) => [r.symbol, r.name, r.sectorName, ...r.cells.map((c) => c.state)]))}><Download className="w-3 h-3" /> CSV</button>
        } />
        <div className="p-3">
          {rules.length === 0 ? <div className="text-[11px] text-[var(--wt-muted)]">Tidak ada aturan aktif. Tambahkan rule untuk melihat matriks PASS/FAIL/NOT AVAILABLE.</div> : (
            <EChartBox option={coverageOption} height={Math.max(220, Math.min(520, 70 + coverage.rows.length * 22))} exportFilename="screener-coverage-matrix" allowSvgExport onChartClick={(p: any) => { const idx = p?.data?.[1]; const row = coverage.rows[idx]; if (row) onSelectSymbol(row.symbol); }} />
          )}
          <div className="flex gap-2 mt-2 text-[10px]"><span className="text-[#21D6A3]">■ PASS</span><span className="text-[#FF647C]">■ FAIL</span><span className="text-[#FFBD59]">■ NOT AVAILABLE</span></div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <Panel>
            <SectionHeader title="Factor Contribution Waterfall (Explainability)" subtitle={selected ? `Penjelasan skor aturan untuk ${selected.symbol} — ${selected.name}` : 'Pilih emiten untuk melihat penjelasan.'} meta={explanation ? [`Skor ${explanation.finalScore ?? '—'}/100`, explanation.verdict] : []} actions={
              <select className="wt-input !py-1 !px-2 !text-[11px] font-mono max-w-[180px]" value={selected?.symbol ?? ''} onChange={(e) => onSelectSymbol(e.target.value)}>
                {stocks.slice(0, 120).map((s) => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
              </select>
            } />
            <div className="p-3">
              {!explanation ? <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — tidak ada emiten terpilih.</div> : (
                <>
                  <FinancialWaterfall title={undefined} steps={waterfallSteps} valueFormatter={(v: number) => `${v.toFixed(1)}`} height={280} loading={false} emptyMessage="Tidak ada kontribusi." />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <StatusTextBadge label={`Pass ${explanation.passedRuleCount}`} tone="positive" />
                    <StatusTextBadge label={`Fail ${explanation.failedRuleCount}`} tone="negative" />
                    <StatusTextBadge label={`Missing ${explanation.missingRuleCount}`} tone="warning" />
                    <StatusTextBadge label={`Coverage ${explanation.coveragePct}%`} tone="info" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3 text-[10px]">
                    <div className="rounded border border-[var(--wt-border)] p-2">
                      <div className="font-mono uppercase text-[var(--wt-muted)] mb-1">Why passed / failed</div>
                      {explanation.contributions.map((c) => (
                        <div key={c.field + c.op + c.threshold} className="flex justify-between gap-2 py-0.5 border-b border-[var(--wt-border)] last:border-0">
                          <span className="text-[var(--wt-text)]">{c.label} {c.op} {c.threshold}</span>
                          <span className={c.status === 'POSITIVE' ? 'text-[#21D6A3]' : c.status === 'NEGATIVE' ? 'text-[#FF647C]' : 'text-[#FFBD59]'}>{c.status}{c.value != null ? ` (${Number(c.value).toFixed(2)})` : ' (MISSING)'}</span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded border border-[var(--wt-border)] p-2 space-y-1.5">
                      <div><span className="text-[var(--wt-muted)]">Faktor terkuat: </span><span className="text-[var(--wt-text)]">{explanation.strongest ? `${explanation.strongest.label} (${((explanation.strongest.contribution ?? 0) * 100).toFixed(1)} pt)` : 'INSUFFICIENT DATA'}</span></div>
                      <div><span className="text-[var(--wt-muted)]">Faktor terlemah: </span><span className="text-[var(--wt-text)]">{explanation.weakest ? `${explanation.weakest.label} (${((explanation.weakest.contribution ?? 0) * 100).toFixed(1)} pt)` : 'INSUFFICIENT DATA'}</span></div>
                      <div><span className="text-[var(--wt-muted)]">Data missing: </span><span className="text-[var(--wt-text)]">{explanation.missing.length ? explanation.missing.map((m) => m.label).join(', ') : 'Tidak ada'}</span></div>
                      <div><span className="text-[var(--wt-muted)]">Valuation caveat: </span><span className="text-[var(--wt-text)]">PER/PBV rendah tidak otomatis undervalued; cek kualitas laba, leverage, dan siklus.</span></div>
                      <div><span className="text-[var(--wt-muted)]">Risk flags: </span><span className="text-[var(--wt-text)]">{[explanation.missingRuleCount > 0 ? 'Data tidak lengkap' : null, explanation.failedRuleCount > 0 ? 'Ada rule gagal' : null, (selected?.ratios?.der ?? 0) > 2 ? 'Leverage tinggi (DER>2)' : null].filter(Boolean).join(' · ') || 'Tidak ada flag dari rule aktif'}</span></div>
                      <button type="button" className="mt-2 text-[var(--wt-blue)] hover:underline" onClick={() => selected && navigate(`/stocks/${selected.symbol}`)}>Buka Module 02 Company Workspace →</button>
                    </div>
                  </div>
                  <div className="text-[9px] text-[var(--wt-muted)] mt-2">{explanation.methodology}</div>
                </>
              )}
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-5">
          <Panel>
            <SectionHeader title="Dynamic Ranking Bump Chart" subtitle="Riwayat peringkat dari snapshot screening yang disimpan pengguna." meta={[`${snapshots.length} snapshot tersimpan`]} actions={
              <div className="flex gap-1.5"><button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px]" onClick={handleSaveSnapshot}><Save className="w-3 h-3" /> Simpan snapshot</button><button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[rgba(255,189,89,0.35)] text-[10px] text-[#FFBD59]" onClick={handleLoadDemoSnapshots}>Demo simulasi</button></div>
            } />
            <div className="p-3">
              {snapshots.length < 2 ? (
                <div className="text-[11px] text-[var(--wt-muted)] space-y-2">
                  <StatusTextBadge label="INSUFFICIENT DATA" tone="warning" />
                  <p>Belum ada riwayat snapshot peringkat yang cukup (butuh minimal 2 snapshot tersimpan). Grafik bump tidak dipabrikasi.</p>
                  <p>Klik "Simpan snapshot" untuk menyimpan peringkat nyata, atau "Demo simulasi" untuk memuat ilustrasi bump chart berlabel <b>DEMO SIMULATED</b> (bukan histori pasar nyata).</p>
                </div>
              ) : (
                <>
                  <EChartBox option={bumpOption} height={320} exportFilename="screener-ranking-bump" allowSvgExport />
                  <div className="text-[9px] text-[var(--wt-muted)] mt-1">Sumbu Y terbalik (rank 1 di atas). Hanya snapshot yang benar-benar disimpan yang ditampilkan; tidak ada data historis sintetis.</div>
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
