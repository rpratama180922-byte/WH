import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink, Layers3 } from 'lucide-react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { Panel, SectionHeader, StatusTextBadge, EChartBox } from '../ui/TerminalPrimitives.tsx';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import {
  buildCompanyFingerprint,
  buildOwnershipSunburst,
  buildQualityUniverse,
  buildValuationBeeswarm,
  formatMetricValue,
  layoutBeeswarm,
  leverageLabel,
  qualityLabel,
  type QualityXAxis,
  type QualityYAxis,
  type ValuationMetric,
} from '../../lib/listedCompanyIntelligence.ts';
import { formatCompactIDR } from '../../lib/finance.ts';

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

const METRIC_LABEL: Record<ValuationMetric, string> = { PER: 'PER (x)', PBV: 'PBV (x)', EV_EBITDA: 'EV/EBITDA (x)' };

export function ValuationBeeswarmPanel({ stocks, sector, onSectorChange, sectors }: {
  stocks: StockSummary[];
  sector: string;
  onSectorChange: (s: string) => void;
  sectors: string[];
}) {
  const [metric, setMetric] = useState<ValuationMetric>('PER');
  const built = useMemo(() => buildValuationBeeswarm({ stocks, metric, sector }), [stocks, metric, sector]);
  const laid = useMemo(() => layoutBeeswarm(built.points), [built.points]);

  const option = useMemo<EChartsCoreOption>(() => {
    const normal = laid.filter((p) => !p.isOutlier);
    const outliers = laid.filter((p) => p.isOutlier);
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const d = p?.data?.raw; if (!d) return '';
          return `<b>${d.symbol}</b> — ${d.name}<br/>Sektor: ${d.sectorName}<br/>${metric}: ${d.value}<br/>Persentil sektor: P${d.percentile}<br/>${d.isOutlier ? '<span style="color:#FFBD59">Outlier (IQR 1.5×)</span><br/>' : ''}<span style="opacity:.7">Persentil bukan sinyal undervalued otomatis.</span>`;
        },
      },
      grid: { left: 55, right: 20, top: 25, bottom: 45 },
      xAxis: {
        type: 'value', name: METRIC_LABEL[metric], nameLocation: 'middle', nameGap: 28,
        nameTextStyle: { color: '#8FA3BF' }, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' },
        splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } },
      },
      yAxis: { type: 'value', min: -2, max: 2, show: false, splitLine: { show: false } },
      series: [
        {
          name: 'Emiten', type: 'scatter', symbolSize: 9,
          data: normal.map((p) => ({ value: [p.x, p.y], raw: p, itemStyle: { color: 'rgba(37,217,248,0.78)' } })),
          markArea: built.q1 != null && built.q3 != null ? {
            silent: true,
            itemStyle: { color: 'rgba(71,123,255,0.08)' },
            label: { show: true, color: '#8FA3BF', fontSize: 9, position: 'insideTop' },
            data: [[{ name: 'Q1-Q3', xAxis: built.q1 }, { xAxis: built.q3 }]],
          } : undefined,
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: '#FFBD59', type: 'dashed', width: 1.2 },
            label: { color: '#FFBD59', fontSize: 9, fontFamily: 'JetBrains Mono', formatter: (p: any) => `${p.name} ${p.value}` },
            data: [
              ...(built.median != null ? [{ name: 'Median', xAxis: built.median }] : []),
              ...(built.q1 != null ? [{ name: 'Q1', xAxis: built.q1, lineStyle: { color: '#8FA3BF' } }] : []),
              ...(built.q3 != null ? [{ name: 'Q3', xAxis: built.q3, lineStyle: { color: '#8FA3BF' } }] : []),
            ],
          },
        },
        {
          name: 'Outlier', type: 'scatter', symbolSize: 10,
          data: outliers.map((p) => ({ value: [p.x, p.y], raw: p, itemStyle: { color: '#FF647C', borderColor: '#FF647C' } })),
        },
      ],
    } as EChartsCoreOption;
  }, [laid, built, metric]);

  const missingNeg = built.points.filter((p) => p.missingReason);

  return (
    <Panel className="overflow-hidden">
      <SectionHeader
        title="Valuation Distribution Beeswarm"
        subtitle={`Setiap titik = 1 emiten. Posisi dibandingkan dengan distribusi ${sector === 'ALL' ? 'seluruh universe' : `sektor ${sector}`}.`}
        meta={[`${built.sampleSize} sampel valid`, `${built.missingCount} missing`, `${built.negativeExcludedCount} laba negatif`]}
        actions={
          <div className="flex items-center gap-2">
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" value={metric} onChange={(e) => setMetric(e.target.value as ValuationMetric)}>
              <option value="PER">PER</option><option value="PBV">PBV</option><option value="EV_EBITDA">EV/EBITDA</option>
            </select>
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono max-w-[180px]" value={sector} onChange={(e) => onSectorChange(e.target.value)}>
              <option value="ALL">Semua Sektor</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px]" onClick={() => downloadCsv(`valuation-beeswarm-${metric}.csv`, ['symbol', 'name', 'sector', metric, 'percentile', 'outlier', 'negative_earnings', 'note'], built.points.map((p) => [p.symbol, p.name, p.sectorName, Number.isFinite(p.value) ? p.value : null, p.percentile || null, p.isOutlier ? 'YES' : 'NO', p.isNegativeEarnings ? 'YES' : 'NO', p.missingReason]))}>
              <Download className="w-3 h-3" /> CSV
            </button>
          </div>
        }
      />
      <div className="p-3">
        <EChartBox option={option} height={280} loading={false} empty={laid.length === 0} emptyMessage={`INSUFFICIENT DATA — tidak ada ${metric} valid untuk sektor terpilih.`} exportFilename={`valuation-beeswarm-${metric.toLowerCase()}`} allowSvgExport />
        <div className="flex flex-wrap gap-1.5 mt-2">
          <StatusTextBadge label={`Median ${built.median ?? '—'}`} tone="info" />
          <StatusTextBadge label={`Q1 ${built.q1 ?? '—'}`} tone="neutral" />
          <StatusTextBadge label={`Q3 ${built.q3 ?? '—'}`} tone="neutral" />
          <StatusTextBadge label={`Min ${built.min ?? '—'} / Max ${built.max ?? '—'}`} tone="neutral" />
        </div>
        <div className="text-[9px] text-[var(--wt-muted)] mt-1.5">{built.methodology}</div>
        {missingNeg.length > 0 && (
          <details className="mt-2 text-[10px] text-[var(--wt-muted)]">
            <summary className="cursor-pointer">Data missing / caveat ({missingNeg.length})</summary>
            <div className="mt-1 max-h-24 overflow-auto space-y-0.5">
              {missingNeg.slice(0, 30).map((p) => <div key={p.symbol}><span className="font-mono text-[var(--wt-text)]">{p.symbol}</span> — {p.missingReason}</div>)}
              {missingNeg.length > 30 && <div>… {missingNeg.length - 30} lainnya.</div>}
            </div>
          </details>
        )}
      </div>
    </Panel>
  );
}

const QUALITY_COLORS: Record<string, string> = {
  HIGH_QUALITY: '#21D6A3',
  PROFITABLE: '#25D9F8',
  WEAK: '#FFBD59',
  LOSS_MAKING: '#FF647C',
  NO_DATA: '#6B7280',
};

export function FundamentalQualityPanel({ stocks, sector, sectors, onSectorChange, selected, onToggleCompare }: {
  stocks: StockSummary[];
  sector: string;
  sectors: string[];
  onSectorChange: (s: string) => void;
  selected: string[];
  onToggleCompare: (symbol: string) => void;
}) {
  const [xAxis, setXAxis] = useState<QualityXAxis>('ROE');
  const [yAxis, setYAxis] = useState<QualityYAxis>('REVENUE_GROWTH');
  const built = useMemo(() => buildQualityUniverse({ stocks, xAxis, yAxis, sector }), [stocks, xAxis, yAxis, sector]);
  const plotted = useMemo(() => built.points.filter((p) => p.x != null && p.y != null && p.marketCap != null), [built.points]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  // sector benchmark medians (for reference lines)
  const benchmark = useMemo(() => {
    const xs = plotted.map((p) => p.x as number).sort((a, b) => a - b);
    const ys = plotted.map((p) => p.y as number).sort((a, b) => a - b);
    const mid = (arr: number[]) => arr.length ? arr[Math.floor(arr.length / 2)] : null;
    return { x: mid(xs), y: mid(ys) };
  }, [plotted]);

  const option = useMemo<EChartsCoreOption>(() => {
    const byClass = (cls: string) => plotted.filter((p) => p.colorKey === cls);
    const makeSeries = (cls: string, name: string) => ({
      name,
      type: 'scatter',
      symbolSize: (val: number[]) => {
        const cap = val[2] || 1;
        return Math.max(8, Math.min(34, 7 + Math.sqrt(cap / 1e12) * 6));
      },
      data: byClass(cls).map((p) => ({ value: [p.x, p.y, p.marketCap, p.symbol], raw: p, itemStyle: { color: QUALITY_COLORS[cls], opacity: selectedSet.size === 0 || selectedSet.has(p.symbol) ? 0.85 : 0.18, borderColor: selectedSet.has(p.symbol) ? '#E6EDF7' : QUALITY_COLORS[cls], borderWidth: selectedSet.has(p.symbol) ? 2 : 0 } })),
      markLine: cls === 'HIGH_QUALITY' ? {
        silent: true, symbol: 'none',
        lineStyle: { color: 'rgba(143,163,191,0.35)', type: 'dashed' },
        label: { color: '#8FA3BF', fontSize: 9 },
        data: [
          ...(benchmark.x != null ? [{ name: 'Median X', xAxis: benchmark.x }] : []),
          ...(benchmark.y != null ? [{ name: 'Median Y', yAxis: benchmark.y }] : []),
        ],
      } : undefined,
    });
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const d = p?.data?.raw; if (!d) return '';
          return `<b>${d.symbol}</b> — ${d.name}<br/>Sektor: ${d.sectorName}<br/>${built.xLabel}: ${d.x}%<br/>${built.yLabel}: ${d.y}%<br/>Market Cap: ${formatCompactIDR(d.marketCap)}<br/>Kualitas: ${qualityLabel(d.qualityClass)}<br/>Leverage: ${leverageLabel(d.leverageClass)}<br/><span style="opacity:.7">Klik titik untuk bandingkan / buka detail.</span>`;
        },
      },
      legend: { textStyle: { color: '#8FA3BF', fontSize: 10 }, top: 0 },
      grid: { left: 58, right: 20, top: 34, bottom: 45 },
      xAxis: { type: 'value', name: built.xLabel, nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: '#8FA3BF' }, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      yAxis: { type: 'value', name: built.yLabel, nameTextStyle: { color: '#8FA3BF' }, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.10)' } } },
      series: [
        makeSeries('HIGH_QUALITY', 'Kualitas Tinggi'),
        makeSeries('PROFITABLE', 'Profitabel'),
        makeSeries('WEAK', 'Lemah'),
        makeSeries('LOSS_MAKING', 'Rugi / Margin Negatif'),
      ],
    } as EChartsCoreOption;
  }, [plotted, built, benchmark, selectedSet]);

  return (
    <Panel className="overflow-hidden">
      <SectionHeader
        title="Fundamental Quality Universe"
        subtitle="Bubble = emiten; ukuran = market cap; warna = klasifikasi kualitas (ROE/ROIC + net margin). Bukan rekomendasi."
        meta={[`${plotted.length} emiten terplot`, `${built.points.length - plotted.length} tidak lengkap`]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" value={xAxis} onChange={(e) => setXAxis(e.target.value as QualityXAxis)}>
              <option value="ROE">X: ROE</option><option value="ROIC">X: ROIC</option>
            </select>
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" value={yAxis} onChange={(e) => setYAxis(e.target.value as QualityYAxis)}>
              <option value="REVENUE_GROWTH">Y: Pertumbuhan Pendapatan</option><option value="EPS_GROWTH">Y: Pertumbuhan EPS</option>
            </select>
            <select className="wt-input !py-1 !px-2 !text-[11px] font-mono max-w-[170px]" value={sector} onChange={(e) => onSectorChange(e.target.value)}>
              <option value="ALL">Semua Sektor</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        }
      />
      <div className="p-3">
        <EChartBox option={option} height={320} loading={false} empty={plotted.length === 0} emptyMessage="INSUFFICIENT DATA — tidak ada emiten dengan data sumbu lengkap." exportFilename="fundamental-quality-universe" allowSvgExport onChartClick={(p: any) => { const sym = p?.data?.raw?.symbol; if (sym) onToggleCompare(sym); }} />
        <div className="text-[9px] text-[var(--wt-muted)] mt-1.5">{built.methodology} Benchmark garis putus-putus = median sektor/universe yang sedang ditampilkan.</div>
      </div>
    </Panel>
  );
}

function pctBar(value: number | null, max = 100, tone = '#477BFF') {
  const w = value == null ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="h-1.5 rounded-full bg-[rgba(71,123,255,0.12)] overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${w}%`, background: tone }} />
    </div>
  );
}

export function OwnershipSunburstPanel({ symbol }: { symbol: string | null }) {
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!symbol) { setPayload(null); setError(null); return; }
    let cancelled = false;
    setLoading(true); setError(null);
    fetch(`/api/market/stocks/${encodeURIComponent(symbol)}`)
      .then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((j) => { if (!cancelled) setPayload(j); })
      .catch((e) => { if (!cancelled) setError(String(e?.message || e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [symbol]);

  const built = useMemo(() => {
    if (!symbol) return null;
    const holders = (payload?.shareholders || []).map((s: any) => ({ holderName: s.holderName, holderType: s.holderType, ownershipPct: Number(s.ownershipPct) }));
    return buildOwnershipSunburst({ symbol, shareholders: holders });
  }, [symbol, payload]);

  const option = useMemo<EChartsCoreOption>(() => {
    if (!built || built.status !== 'OK') return {};
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const d = p?.data;
          if (!d) return '';
          return `<b>${d.name}</b><br/>Kepemilikan: ${d.value}%<br/>${d.holderType ? `Tipe record: ${d.holderType}<br/>` : ''}${d.note ?? ''}`;
        },
      },
      series: [{
        type: 'sunburst',
        radius: ['18%', '92%'],
        sort: undefined,
        emphasis: { focus: 'ancestor' },
        label: { rotate: 'radial', color: '#E6EDF7', fontSize: 9, minAngle: 8 },
        itemStyle: { borderColor: '#080D18', borderWidth: 1.5 },
        levels: [
          {},
          { r0: '18%', r: '45%', label: { rotate: 'tangential' } },
          { r0: '45%', r: '92%', label: { align: 'right' } },
        ],
        data: (built.nodes[0]?.children || []).map((c, i) => ({
          name: c.name,
          value: c.value,
          holderType: c.holderType,
          nodeType: c.nodeType,
          note: c.note,
          itemStyle: { color: c.nodeType === 'UNACCOUNTED' ? '#334155' : c.holderType === 'CONTROLLING' ? '#FFBD59' : c.holderType === 'PUBLIC' ? '#25D9F8' : ['#477BFF', '#21D6A3', '#A78BFA', '#FF647C', '#F59E0B'][i % 5] },
        })),
      }],
    } as EChartsCoreOption;
  }, [built]);

  return (
    <Panel className="overflow-hidden">
      <SectionHeader
        title="Ownership Structure Sunburst"
        subtitle={symbol ? `Struktur kepemilikan ${symbol} dari record shareholders snapshot.` : 'Pilih emiten (klik baris / compare) untuk melihat struktur kepemilikan.'}
        meta={built && built.status === 'OK' ? [`Top-1 ${built.concentrationTop1Pct ?? '—'}%`, `Top-3 ${built.concentrationTop3Pct ?? '—'}%`, `Public float ${built.publicFloatPct ?? 'INSUFFICIENT DATA'}%`] : []}
      />
      <div className="p-3">
        {!symbol ? (
          <div className="text-[11px] text-[var(--wt-muted)] py-8 text-center">Pilih emiten pada tabel atau bubble chart untuk memuat ownership structure.</div>
        ) : loading ? (
          <div className="text-[11px] text-[var(--wt-muted)] py-8 text-center">Memuat data pemegang saham {symbol}…</div>
        ) : error ? (
          <div className="text-[11px] text-[var(--wt-negative)] py-4">Gagal memuat shareholder: {error}</div>
        ) : !built || built.status !== 'OK' ? (
          <div className="text-[11px] text-[var(--wt-muted)] py-4">
            <StatusTextBadge label="INSUFFICIENT DATA" tone="warning" />
            <div className="mt-2">{built?.caveats[0] ?? 'Data pemegang saham tidak tersedia.'}</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7">
              <EChartBox option={option} height={300} exportFilename={`ownership-${symbol}`} allowSvgExport />
            </div>
            <div className="lg:col-span-5 space-y-2">
              <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">Konsentrasi & Float</div>
              <div className="space-y-1.5">
                <div><div className="flex justify-between text-[10px] mb-0.5"><span className="text-[var(--wt-muted)]">Top-1 holder</span><span className="font-mono text-[var(--wt-text)]">{built.concentrationTop1Pct ?? '—'}%</span></div>{pctBar(built.concentrationTop1Pct, 100, '#FFBD59')}</div>
                <div><div className="flex justify-between text-[10px] mb-0.5"><span className="text-[var(--wt-muted)]">Top-3 holders</span><span className="font-mono text-[var(--wt-text)]">{built.concentrationTop3Pct ?? '—'}%</span></div>{pctBar(built.concentrationTop3Pct, 100, '#477BFF')}</div>
                <div><div className="flex justify-between text-[10px] mb-0.5"><span className="text-[var(--wt-muted)]">Public float (record/residual)</span><span className="font-mono text-[var(--wt-text)]">{built.publicFloatPct ?? 'INSUFFICIENT DATA'}%</span></div>{pctBar(built.publicFloatPct, 100, '#25D9F8')}</div>
              </div>
              <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)] mt-3">Pemegang Tercatat</div>
              <div className="max-h-[180px] overflow-auto space-y-1">
                {(built.nodes[0]?.children || []).filter((c) => c.nodeType === 'HOLDER').map((c) => (
                  <div key={c.name} className="flex items-center justify-between gap-2 text-[10px] border-b border-[var(--wt-border)] pb-1">
                    <div className="min-w-0"><div className="text-[var(--wt-text)] truncate">{c.name}</div><div className="text-[var(--wt-muted)]">{c.holderType}</div></div>
                    <div className="font-mono text-[var(--wt-text)] whitespace-nowrap">{c.value}%</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {built && (
          <div className="mt-2 space-y-0.5">
            {built.caveats.map((c, i) => <div key={i} className="text-[9px] text-[var(--wt-muted)]">• {c}</div>)}
          </div>
        )}
      </div>
    </Panel>
  );
}

export function CompanyFingerprintPanel({ stock, peers }: { stock: StockSummary | null; peers: StockSummary[] }) {
  const fp = useMemo(() => (stock ? buildCompanyFingerprint({ stock, sectorPeers: peers }) : null), [stock, peers]);
  return (
    <Panel className="overflow-hidden">
      <SectionHeader
        title="Company Financial Fingerprint"
        subtitle={stock ? `${stock.symbol} — ${stock.name} · normalisasi persentil relatif terhadap sektor ${stock.sectorName}.` : 'Pilih emiten untuk melihat fingerprint fundamental.'}
        meta={fp ? [`Periode: ${fp.period ?? 'N/A'}`, `Mata uang: ${fp.currency}`, `Sumber: ${fp.source}`, `Kelengkapan ${fp.completenessPct}%`] : []}
      />
      <div className="p-3">
        {!fp || !stock ? (
          <div className="text-[11px] text-[var(--wt-muted)] py-8 text-center">Pilih emiten pada tabel / bubble chart untuk melihat profil fundamental multi-metrik.</div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
              {fp.metrics.map((m) => {
                const pct = m.percentile;
                const tone = m.status !== 'OK' ? '#334155' : (pct ?? 0) >= 66 ? '#21D6A3' : (pct ?? 0) >= 33 ? '#FFBD59' : '#FF647C';
                return (
                  <div key={m.key} className="min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[10px] mb-0.5">
                      <span className="text-[var(--wt-muted)]">{m.label} <span className="opacity-60">({m.direction === 'HIGH_BETTER' ? 'higher better' : 'lower better'})</span></span>
                      <span className="font-mono text-[var(--wt-text)] whitespace-nowrap">{formatMetricValue(m)}{pct != null ? <span className="text-[var(--wt-muted)]"> · P{pct}</span> : ''}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[rgba(71,123,255,0.10)] overflow-hidden border border-[rgba(71,123,255,0.10)]">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct ?? 0}%`, background: tone, opacity: m.status === 'OK' ? 0.9 : 0.25 }} />
                    </div>
                    <div className="flex justify-between text-[9px] text-[var(--wt-muted)] mt-0.5">
                      <span>Median sektor: {m.sectorMedian == null ? 'N/A' : `${m.sectorMedian}${m.unit}`}</span>
                      {m.note && <span className="text-[var(--wt-warning)] truncate ml-2">{m.note}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-[9px] text-[var(--wt-muted)] mt-1">Persentil dihitung terhadap peer sektor pada snapshot rasio saat ini (bukan peringkat absolut kualitas investasi). "Lower better" dibalik agar bar yang lebih panjang = posisi relatif lebih baik. PER/PBV rendah bukan sinyal undervalued otomatis; laba negatif/rasio tidak bermakna ditandai N/A.</div>
          </div>
        )}
      </div>
    </Panel>
  );
}

export function CompareStrip({ symbols, stocks, onRemove, onFocus }: { symbols: string[]; stocks: StockSummary[]; onRemove: (s: string) => void; onFocus: (s: string) => void }) {
  const navigate = useNavigate();
  const rows = symbols.map((s) => stocks.find((x) => x.symbol === s)).filter(Boolean) as StockSummary[];
  if (rows.length === 0) return null;
  return (
    <Panel className="overflow-hidden">
      <SectionHeader title="Perbandingan Emiten Terpilih" meta={[`${rows.length} emiten`]} />
      <div className="p-3 overflow-auto">
        <table className="w-full text-[11px] min-w-[760px]">
          <thead>
            <tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
              <th className="text-left p-2">Emiten</th><th className="text-left p-2">Sektor</th><th className="text-right p-2">Mkt Cap</th><th className="text-right p-2">PER</th><th className="text-right p-2">PBV</th><th className="text-right p-2">ROE</th><th className="text-right p-2">Rev G.</th><th className="text-right p-2">DER</th><th className="text-right p-2">Div Yield</th><th className="text-right p-2">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.symbol} className="border-b border-[var(--wt-border)] hover:bg-[var(--wt-blue-soft)]">
                <td className="p-2"><button className="font-mono font-semibold text-[var(--wt-blue)] hover:underline" onClick={() => onFocus(s.symbol)}>{s.symbol}</button><div className="text-[10px] text-[var(--wt-muted)] truncate max-w-[180px]">{s.name}</div></td>
                <td className="p-2 text-[var(--wt-muted)]">{s.sectorName}</td>
                <td className="p-2 text-right font-mono">{formatCompactIDR(s.marketCap)}</td>
                <td className="p-2 text-right font-mono">{s.ratios?.per != null ? `${s.ratios.per.toFixed(1)}x` : '—'}</td>
                <td className="p-2 text-right font-mono">{s.ratios?.pbv != null ? `${s.ratios.pbv.toFixed(2)}x` : '—'}</td>
                <td className="p-2 text-right font-mono">{s.ratios?.roePct != null ? `${s.ratios.roePct.toFixed(1)}%` : '—'}</td>
                <td className="p-2 text-right font-mono">{s.ratios?.revenueGrowthPct != null ? `${s.ratios.revenueGrowthPct.toFixed(1)}%` : '—'}</td>
                <td className="p-2 text-right font-mono">{s.ratios?.der != null ? `${s.ratios.der.toFixed(2)}x` : '—'}</td>
                <td className="p-2 text-right font-mono">{s.ratios?.dividendYieldPct != null ? `${s.ratios.dividendYieldPct.toFixed(2)}%` : '—'}</td>
                <td className="p-2 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button type="button" className="px-2 py-1 rounded border border-[var(--wt-border)] text-[10px]" onClick={() => navigate(`/stocks/${s.symbol}`)} title="Buka Company Workspace"><ExternalLink className="w-3 h-3" /></button>
                    <button type="button" className="px-2 py-1 rounded border border-[var(--wt-border)] text-[10px]" onClick={() => onRemove(s.symbol)}>Hapus</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function CompanySelectionHint({ selectedSymbol, onOpenWorkspace }: { selectedSymbol: string | null; onOpenWorkspace: () => void }) {
  if (!selectedSymbol) return null;
  return (
    <div className="flex items-center gap-2 text-[10px] text-[var(--wt-muted)]">
      <Layers3 className="w-3.5 h-3.5" />
      <span>Fokus: <span className="font-mono text-[var(--wt-text)]">{selectedSymbol}</span></span>
      <button type="button" className="text-[var(--wt-blue)] hover:underline" onClick={onOpenWorkspace}>Buka Module 02 Company Workspace →</button>
    </div>
  );
}
