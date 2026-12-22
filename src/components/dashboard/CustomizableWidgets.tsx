import React, { useEffect, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  GripVertical,
  Eye,
  EyeOff,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';

export interface WidgetConfigItem<T extends string = string> {
  id: T;
  title: string;
  description: string;
  enabled: boolean;
}

export type PortfolioWidgetId =
  | 'executive_dashboard'
  | 'portfolio_comparison'
  | 'mandate_evaluator'
  | 'ai_risk_doctor'
  | 'monte_carlo_stress'
  | 'monthly_performance'
  | 'suitability_candidates'
  | 'portfolio_news';

export type PortfolioWidgetConfig = WidgetConfigItem<PortfolioWidgetId>;

export const DEFAULT_PORTFOLIO_WIDGETS: PortfolioWidgetConfig[] = [
  {
    id: 'executive_dashboard',
    title: 'Dasbor Eksekutif & Grafik Portofolio',
    description: 'Ringkasan nilai pasar, kas RDN, alokasi sektor, dan kurva kinerja.',
    enabled: true,
  },
  {
    id: 'portfolio_comparison',
    title: 'Perbandingan Multi-Portofolio & IHSG',
    description: 'Kurva kinerja Base=100, alpha, Sharpe, Beta, dan drawdown terhadap IHSG.',
    enabled: true,
  },
  {
    id: 'mandate_evaluator',
    title: 'Evaluator Kecocokan Mandat IPS',
    description: 'Uji batas bobot saham tunggal, sektor, dan kapasitas likuiditas ADV.',
    enabled: true,
  },
  {
    id: 'ai_risk_doctor',
    title: 'AI Portfolio Risk Doctor',
    description: 'Skor kesehatan portofolio, VaR 95%, dividen, dan diagnosis Gemini AI.',
    enabled: true,
  },
  {
    id: 'monte_carlo_stress',
    title: 'Uji Stres Monte Carlo & Black Swan',
    description: 'Simulasi ketahanan skenario krisis 1998, 2008, 2020, dan shock kustom.',
    enabled: true,
  },
  {
    id: 'monthly_performance',
    title: 'Evaluasi Kinerja & Sumber Laba Bulanan',
    description: 'Atribusi P/L terealisasi, belum terealisasi, dividen, dan arus kas.',
    enabled: true,
  },
  {
    id: 'suitability_candidates',
    title: 'Kandidat Saham Sesuai Portofolio',
    description: 'Rekomendasi emiten BEI yang selaras dengan profil mandat portofolio.',
    enabled: true,
  },
  {
    id: 'portfolio_news',
    title: 'Berita & Keterbukaan Emiten Portofolio',
    description: 'Kabar emiten dan aksi korporasi relevan untuk saham yang dimiliki.',
    enabled: true,
  },
];

export type MarketWidgetId =
  | 'command_overview'
  | 'stock_opportunities'
  | 'issuer_news'
  | 'peer_comparison'
  | 'live_order_book'
  | 'quick_shortcuts';

export type MarketWidgetConfig = WidgetConfigItem<MarketWidgetId>;

export const DEFAULT_MARKET_WIDGETS: MarketWidgetConfig[] = [
  {
    id: 'command_overview',
    title: 'Ringkasan Komando Pasar BEI',
    description: 'Indeks utama IHSG/LQ45, sentimen rezim makro, dan arus dana asing.',
    enabled: true,
  },
  {
    id: 'stock_opportunities',
    title: 'Peluang Saham Terkurasi',
    description: 'Peringkat saham berpeluang tinggi hasil penyaringan lintas faktor.',
    enabled: true,
  },
  {
    id: 'issuer_news',
    title: 'Berita & Keterbukaan Emiten BEI',
    description: 'Feed berita korporasi dan keterbukaan informasi langsung ke riset.',
    enabled: true,
  },
  {
    id: 'peer_comparison',
    title: 'Perbandingan Emiten Berdampingan',
    description: 'Komparasi rasio valuasi, profitabilitas, dan momentum antar emiten.',
    enabled: true,
  },
  {
    id: 'live_order_book',
    title: 'Kedalaman Order Book BEI Level 2',
    description: 'Antrian bid/offer fraksi harga BEI beserta ketidakseimbangan likuiditas.',
    enabled: true,
  },
  {
    id: 'quick_shortcuts',
    title: 'Akses Cepat Sub-Modul Pasar',
    description: 'Pintasan menuju Screener, Rotasi Sektor, Dividen, dan Watchlist.',
    enabled: true,
  },
];

export type ResearchWidgetId =
  | 'module_cards'
  | 'stock_detail'
  | 'emiten_thesis'
  | 'peer_comparison'
  | 'esg_carbon'
  | 'earnings_sentiment'
  | 'altman_zscore'
  | 'research_opportunities';

export type ResearchWidgetConfig = WidgetConfigItem<ResearchWidgetId>;

export const DEFAULT_RESEARCH_WIDGETS: ResearchWidgetConfig[] = [
  {
    id: 'module_cards',
    title: 'Kartu Navigasi Analisis Lanjutan',
    description: 'Akses cepat ke Studio Valuasi, DNA Finansial, dan Meja Kerja 20-Modul.',
    enabled: true,
  },
  {
    id: 'stock_detail',
    title: 'Ringkasan Emiten 360°',
    description: 'Harga historis, rasio utama, laporan keuangan, dan profil perusahaan.',
    enabled: true,
  },
  {
    id: 'emiten_thesis',
    title: 'Tesis Investasi Emiten',
    description: 'Ringkasan hipotesis, target harga, dan katalis fundamental emiten.',
    enabled: true,
  },
  {
    id: 'peer_comparison',
    title: 'Perbandingan Rekan Sektor',
    description: 'Komparasi PER, PBV, ROE, margin, dan kinerja saham sejenis.',
    enabled: true,
  },
  {
    id: 'esg_carbon',
    title: 'Matriks ESG & Jejak Karbon',
    description: 'Skor tata kelola, lingkungan, intensitas emisi, dan diagnosis AI.',
    enabled: true,
  },
  {
    id: 'earnings_sentiment',
    title: 'Analisis Sentimen Paparan Kinerja',
    description: 'Nada manajerial, sinyal risiko, dan ringkasan naratif paparan publik.',
    enabled: true,
  },
  {
    id: 'altman_zscore',
    title: 'Prediktor Solvabilitas Altman Z-Score',
    description: 'Evaluasi zona aman/distres neraca beserta interpretasi Gemini AI.',
    enabled: true,
  },
  {
    id: 'research_opportunities',
    title: 'Kandidat Riset Sektor Terkait',
    description: 'Daftar emiten lain yang layak dievaluasi dari perspektif riset ekuitas.',
    enabled: true,
  },
];

export function loadSavedWidgetOrder<T extends string>(
  storageKey: string,
  defaults: WidgetConfigItem<T>[]
): WidgetConfigItem<T>[] {
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Array<{ id: T; enabled: boolean }>;
    if (!Array.isArray(parsed)) return defaults;
    const defaultsMap = new Map(defaults.map((w) => [w.id, w]));
    const ordered: WidgetConfigItem<T>[] = [];
    const seen = new Set<T>();
    for (const item of parsed) {
      const def = defaultsMap.get(item.id);
      if (def && !seen.has(item.id)) {
        seen.add(item.id);
        ordered.push({ ...def, enabled: Boolean(item.enabled) });
      }
    }
    for (const def of defaults) {
      if (!seen.has(def.id)) ordered.push(def);
    }
    return ordered;
  } catch {
    return defaults;
  }
}

export function saveWidgetOrder<T extends string>(
  storageKey: string,
  widgets: WidgetConfigItem<T>[]
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(widgets.map((w) => ({ id: w.id, enabled: w.enabled })))
    );
  } catch {
    // ignore storage quota
  }
}

interface CustomizableWidgetsProps<T extends string = PortfolioWidgetId> {
  widgets: WidgetConfigItem<T>[];
  onChange: (next: WidgetConfigItem<T>[]) => void;
  onReset: () => void;
  title?: string;
  buttonTitle?: string;
}

export function CustomizableWidgets<T extends string = PortfolioWidgetId>({
  widgets,
  onChange,
  onReset,
  title = 'Susunan & Visibilitas Widget Beranda',
  buttonTitle = 'Atur susunan dan visibilitas widget pada tampilan ini',
}: CustomizableWidgetsProps<T>) {
  const [open, setOpen] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const activeCount = widgets.filter((w) => w.enabled).length;

  const toggleWidget = (id: T) => {
    onChange(widgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)));
  };

  const moveWidget = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= widgets.length || fromIdx === toIdx) return;
    const updated = [...widgets];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    onChange(updated);
  };

  const handleDragOver = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === targetIdx) return;
    moveWidget(draggedIdx, targetIdx);
    setDraggedIdx(targetIdx);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        data-testid="customizable-widgets-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="wt-btn-secondary !h-7 !px-2.5 !text-[11px] flex items-center gap-1.5"
        title={buttonTitle}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
        <span>Atur Widget</span>
        <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-text)] tabular-nums">
          {activeCount}/{widgets.length}
        </span>
      </button>

      {open && (
        <div
          data-testid="customizable-widgets-popover"
          className="absolute right-0 mt-2 w-[320px] sm:w-[360px] rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-xl z-50 p-3 space-y-2.5 text-xs"
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--wt-border)]">
            <div>
              <h4 className="font-heading text-xs font-semibold text-[var(--wt-text)]">
                {title}
              </h4>
              <p className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
                Seret atau gunakan panah untuk mengurutkan, lalu klik ikon mata untuk menampilkan atau menyembunyikan widget.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
              aria-label="Tutup pengaturan widget"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
            {widgets.map((widget, idx) => (
              <div
                key={widget.id}
                draggable
                onDragStart={() => setDraggedIdx(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragEnd={() => setDraggedIdx(null)}
                className={`flex items-center justify-between gap-2 p-2 rounded-lg border transition-colors cursor-grab active:cursor-grabbing ${
                  draggedIdx === idx
                    ? 'border-[var(--wt-blue-text)] bg-[var(--wt-blue-soft)]/50'
                    : widget.enabled
                      ? 'border-[var(--wt-border)] bg-[var(--wt-elevated)]/45 hover:bg-[var(--wt-elevated)]/80'
                      : 'border-[var(--wt-border)]/60 bg-[var(--wt-surface)] opacity-60'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <GripVertical className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-medium text-[var(--wt-text)] truncate">
                      {widget.title}
                    </div>
                    <div className="text-[10px] text-[var(--wt-muted)] line-clamp-1">
                      {widget.description}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, idx - 1)}
                    disabled={idx === 0}
                    className="p-1 rounded text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)] disabled:opacity-30"
                    title="Geser ke atas"
                    aria-label={`Geser ${widget.title} ke atas`}
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, idx + 1)}
                    disabled={idx === widgets.length - 1}
                    className="p-1 rounded text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)] disabled:opacity-30"
                    title="Geser ke bawah"
                    aria-label={`Geser ${widget.title} ke bawah`}
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidget(widget.id)}
                    className={`p-1.5 rounded-md border transition-colors ${
                      widget.enabled
                        ? 'text-[var(--wt-positive)] border-[var(--wt-positive)]/35 bg-[var(--wt-positive)]/10'
                        : 'text-[var(--wt-muted)] border-[var(--wt-border)] bg-[var(--wt-surface)]'
                    }`}
                    title={widget.enabled ? 'Sembunyikan widget' : 'Tampilkan widget'}
                    aria-label={widget.enabled ? `Sembunyikan ${widget.title}` : `Tampilkan ${widget.title}`}
                  >
                    {widget.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--wt-border)]">
            <span className="text-[10.5px] text-[var(--wt-muted)]">
              Tersimpan otomatis di perangkat
            </span>
            <button
              type="button"
              onClick={onReset}
              className="wt-btn-secondary !h-7 !px-2 !text-[10.5px] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
