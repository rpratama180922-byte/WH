import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Maximize2,
  RefreshCw,
  Sparkles,
  X,
  Radar as RadarIcon,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import type { StockSummary } from '../../context/TerminalContext.tsx';

interface MatplotlibChartItem {
  id: string;
  title: string;
  badge: string;
  image: string;
  insight: string;
}

interface DashboardMatplotlibStudioProps {
  stocks: StockSummary[];
  theme: 'light' | 'dark';
}

export const DashboardMatplotlibStudio: React.FC<DashboardMatplotlibStudioProps> = React.memo(
  function DashboardMatplotlibStudio({ stocks, theme }) {
    const [mode, setMode] = useState<'matplotlib' | 'diagrams'>('matplotlib');
    const [charts, setCharts] = useState<MatplotlibChartItem[]>([]);
    const [engine, setEngine] = useState<string>('matplotlib');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [zoomed, setZoomed] = useState<MatplotlibChartItem | null>(null);
    const [downloadingAll, setDownloadingAll] = useState(false);

    const isSvgFallback = engine === 'svg-stdlib' || charts.some((c) => c.image.startsWith('data:image/svg+xml'));

    const loadMatplotlib = useCallback(
      async (forceRefresh = false) => {
        setLoading(true);
        setError(null);
        try {
          const url = `/api/market/matplotlib-charts?theme=${theme}${forceRefresh ? '&refresh=1' : ''}`;
          const res = await fetch(url);
          const data = await res.json();
          if (!res.ok || !data.ok) {
            throw new Error(data.error || 'Gagal memuat grafik analitik.');
          }
          setEngine(typeof data.engine === 'string' ? data.engine : 'matplotlib');
          setCharts(Array.isArray(data.charts) ? data.charts : []);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Gagal memuat visualisasi grafik.');
        } finally {
          setLoading(false);
        }
      },
      [theme]
    );

    useEffect(() => {
      void loadMatplotlib(false);
    }, [loadMatplotlib]);

    // Interactive Recharts Sector Radar & Composed Diagram data (computed from 844 BEI stocks)
    const sectorDiagramData = useMemo(() => {
      const map = new Map<
        string,
        { count: number; sumChg: number; sumRoe: number; cntRoe: number; sumPer: number; cntPer: number; mcapT: number }
      >();
      for (const s of stocks) {
        const sec = s.sectorName || 'Lainnya';
        const cur = map.get(sec) ?? {
          count: 0,
          sumChg: 0,
          sumRoe: 0,
          cntRoe: 0,
          sumPer: 0,
          cntPer: 0,
          mcapT: 0,
        };
        cur.count += 1;
        cur.sumChg += s.changePct;
        cur.mcapT += (s.marketCap ?? 0) / 1e12;
        if (s.ratios?.roePct != null && s.ratios.roePct > -30 && s.ratios.roePct < 60) {
          cur.sumRoe += s.ratios.roePct;
          cur.cntRoe += 1;
        }
        if (s.ratios?.per != null && s.ratios.per > 0 && s.ratios.per < 60) {
          cur.sumPer += s.ratios.per;
          cur.cntPer += 1;
        }
        map.set(sec, cur);
      }
      return [...map.entries()]
        .map(([name, v]) => ({
          sector: name.length > 14 ? `${name.slice(0, 14)}…` : name,
          fullName: name,
          emiten: v.count,
          avgReturn: Number((v.sumChg / Math.max(1, v.count)).toFixed(2)),
          avgRoe: Number((v.cntRoe > 0 ? v.sumRoe / v.cntRoe : 0).toFixed(1)),
          avgPer: Number((v.cntPer > 0 ? v.sumPer / v.cntPer : 0).toFixed(1)),
          mcapT: Number(v.mcapT.toFixed(1)),
        }))
        .sort((a, b) => b.mcapT - a.mcapT)
        .slice(0, 8);
    }, [stocks]);

    const triggerDownload = (href: string, filename: string) => {
      const a = document.createElement('a');
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    const handleDownloadPng = async (chart: MatplotlibChartItem) => {
      const filename = `wealthrio_${chart.id}_${theme}.png`;
      if (!chart.image.startsWith('data:image/svg+xml')) {
        triggerDownload(chart.image, filename);
        return;
      }
      try {
        const img = new Image();
        img.decoding = 'sync';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Gagal merender SVG ke PNG.'));
          img.src = chart.image;
        });
        const scale = 2;
        const w = (img.naturalWidth || 680) * scale;
        const h = (img.naturalHeight || 400) * scale;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas tidak tersedia.');
        ctx.fillStyle = theme === 'dark' ? '#1B1B27' : '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('Gagal membuat file PNG.');
        const url = URL.createObjectURL(blob);
        triggerDownload(url, filename);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengekspor grafik PNG.');
      }
    };

    const handleDownloadSvg = (chart: MatplotlibChartItem) => {
      if (!chart.image.startsWith('data:image/svg+xml')) return;
      triggerDownload(chart.image, `wealthrio_${chart.id}_${theme}.svg`);
    };

    const handleDownloadAllPng = async () => {
      if (charts.length === 0) return;
      setDownloadingAll(true);
      try {
        for (const chart of charts) {
          await handleDownloadPng(chart);
          await new Promise((r) => window.setTimeout(r, 150));
        }
      } finally {
        setDownloadingAll(false);
      }
    };

    return (
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-xs overflow-hidden">
        {/* Studio Header */}
        <div className="px-4 py-3 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/65 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono">
              <span className="inline-flex items-center gap-1 uppercase tracking-[0.08em] font-semibold text-[var(--wt-blue)]">
                <Sparkles className="w-3 h-3" />
                {isSvgFallback ? 'Visual Studio (SVG Fallback)' : 'Python Matplotlib & Visual Studio'}
              </span>
              <span className="text-[var(--wt-muted)]" aria-hidden="true">·</span>
              <span className="text-[var(--wt-muted)]">
                {stocks.length} Emiten BEI · {isSvgFallback ? 'PNG 2× & SVG Vektor' : '150 DPI'}
              </span>
              {isSvgFallback && (
                <span
                  className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[9.5px] font-semibold"
                  title="Paket Python matplotlib/numpy tidak terpasang di environment ini; grafik dirender dengan mesin SVG Python stdlib."
                >
                  Mode Fallback
                </span>
              )}
            </div>
            <h2 className="font-heading text-sm font-bold uppercase tracking-[0.04em] text-[var(--wt-text)]">
              Studio Visualisasi Dashboard — {isSvgFallback ? 'Grafik Kuantitatif' : 'Matplotlib'}, Radar Sektor &amp; Diagram Interaktif
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[var(--wt-bg)] p-0.5 border border-[var(--wt-border)]">
              <button
                type="button"
                onClick={() => setMode('matplotlib')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'matplotlib'
                    ? 'bg-[var(--wt-blue-fill)] text-white shadow-xs'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                {isSvgFallback ? 'Grafik Pasar (4)' : 'Matplotlib (4 Grafik)'}
              </button>
              <button
                type="button"
                onClick={() => setMode('diagrams')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'diagrams'
                    ? 'bg-[var(--wt-blue-fill)] text-white shadow-xs'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <RadarIcon className="w-3.5 h-3.5" />
                Radar &amp; Diagram Interaktif
              </button>
            </div>

            {mode === 'matplotlib' && charts.length > 0 && (
              <button
                type="button"
                onClick={() => void handleDownloadAllPng()}
                disabled={downloadingAll || loading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-50 cursor-pointer"
                title="Unduh semua 4 grafik sebagai file PNG"
              >
                <Download className="w-3.5 h-3.5" />
                {downloadingAll ? 'Mengunduh...' : 'Unduh Semua'}
              </button>
            )}

            {mode === 'matplotlib' && (
              <button
                type="button"
                onClick={() => void loadMatplotlib(true)}
                disabled={loading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Perbarui
              </button>
            )}
          </div>
        </div>

        {/* Mode 1: Python Matplotlib 4-Chart Gallery */}
        {mode === 'matplotlib' && (
          <div className="p-4">
            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 mb-3">
                {error}
              </div>
            )}

            {loading && charts.length === 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-72 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {charts.map((c) => (
                  <article
                    key={c.id}
                    className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                  >
                    <div className="px-3.5 py-2.5 border-b border-[var(--wt-border)] flex items-center justify-between gap-2 bg-[var(--wt-surface)]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-[var(--wt-text)] truncate">{c.title}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] border border-[var(--wt-blue)]/25 shrink-0">
                          {c.badge}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setZoomed(c)}
                          title="Perbesar grafik"
                          className="p-1 rounded-md text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        {c.image.startsWith('data:image/svg+xml') && (
                          <button
                            type="button"
                            onClick={() => handleDownloadSvg(c)}
                            title="Unduh SVG vektor"
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] cursor-pointer"
                          >
                            SVG
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDownloadPng(c)}
                          title={c.image.startsWith('data:image/svg+xml') ? 'Unduh PNG (2× HiDPI)' : 'Unduh PNG 150 DPI'}
                          className="p-1 rounded-md text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="p-2.5 bg-[var(--wt-surface)] flex items-center justify-center">
                      <img
                        src={c.image}
                        alt={c.title}
                        loading="lazy"
                        className="w-full h-auto rounded-lg object-contain cursor-zoom-in"
                        onClick={() => setZoomed(c)}
                      />
                    </div>
                    <div className="px-3.5 py-2 border-t border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-[11px] text-[var(--wt-muted)] leading-snug">
                      <strong className="text-[var(--wt-text)]">Insight:</strong> {c.insight}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Interactive Recharts Radar & Composed Sector Diagram */}
        {mode === 'diagrams' && (
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
                  <RadarIcon className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                  Radar Profitabilitas (ROE %) vs Valuasi (PER x) 8 Sektor Utama
                </h3>
                <span className="text-[10px] font-mono text-[var(--wt-muted)]">Interaktif</span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={sectorDiagramData}>
                    <PolarGrid stroke="var(--wt-border)" />
                    <PolarAngleAxis dataKey="sector" tick={{ fontSize: 10, fill: 'var(--wt-muted)' }} />
                    <PolarRadiusAxis tick={{ fontSize: 9, fill: 'var(--wt-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--wt-surface)',
                        border: '1px solid var(--wt-border)',
                        borderRadius: '8px',
                        fontSize: '11px',
                        color: 'var(--wt-text)',
                      }}
                    />
                    <Radar
                      name="Rata-rata ROE (%)"
                      dataKey="avgRoe"
                      stroke={theme === 'dark' ? '#38BDF8' : '#0284C7'}
                      fill={theme === 'dark' ? '#38BDF8' : '#0284C7'}
                      fillOpacity={0.28}
                    />
                    <Radar
                      name="Rata-rata PER (x)"
                      dataKey="avgPer"
                      stroke={theme === 'dark' ? '#16C784' : '#0E9F6E'}
                      fill={theme === 'dark' ? '#16C784' : '#0E9F6E'}
                      fillOpacity={0.18}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[var(--wt-positive)]" />
                  Diagram Komparasi Market Cap (Triliun IDR) vs Return Harian (%)
                </h3>
                <span className="text-[10px] font-mono text-[var(--wt-muted)]">8 Sektor Terbesar</span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={sectorDiagramData} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--wt-border)" opacity={0.5} />
                    <XAxis dataKey="sector" tick={{ fontSize: 9, fill: 'var(--wt-muted)' }} angle={-18} textAnchor="end" />
                    <YAxis yAxisId="left" tick={{ fontSize: 10, fill: 'var(--wt-muted)' }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: 'var(--wt-muted)' }} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--wt-surface)',
                        border: '1px solid var(--wt-border)',
                        borderRadius: '8px',
                        fontSize: '11px',
                        color: 'var(--wt-text)',
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="mcapT"
                      name="Market Cap (T IDR)"
                      fill={theme === 'dark' ? '#38BDF8' : '#0284C7'}
                      radius={[4, 4, 0, 0]}
                      opacity={0.85}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="avgReturn"
                      name="Return Harian (%)"
                      stroke={theme === 'dark' ? '#16C784' : '#0E9F6E'}
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Zoom Lightbox Modal */}
        {zoomed && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setZoomed(null)}
          >
            <div
              className="max-w-4xl w-full rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-[var(--wt-border)] flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--wt-text)]">{zoomed.title}</span>
                <div className="flex items-center gap-2">
                  {zoomed.image.startsWith('data:image/svg+xml') && (
                    <button
                      type="button"
                      onClick={() => handleDownloadSvg(zoomed)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-text)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh SVG
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDownloadPng(zoomed)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--wt-blue-fill)] text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomed(null)}
                    className="p-1 rounded-lg text-[var(--wt-muted)] hover:text-[var(--wt-text)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-4 flex justify-center bg-[var(--wt-bg)]">
                <img src={zoomed.image} alt={zoomed.title} className="max-h-[70vh] w-auto rounded-lg" />
              </div>
              <div className="px-4 py-3 border-t border-[var(--wt-border)] text-xs text-[var(--wt-muted)]">
                <strong className="text-[var(--wt-text)]">Ringkasan Analitik:</strong> {zoomed.insight}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }
);
