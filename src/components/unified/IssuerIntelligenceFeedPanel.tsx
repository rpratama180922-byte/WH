import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  ExternalLink,
  Megaphone,
  Newspaper,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { openQuickTrade } from '../../lib/quickTrade.ts';

export interface IssuerFeedItem {
  id: string;
  category: 'DISCLOSURE_EVENT' | 'CORPORATE_ACTION' | 'NARRATIVE';
  symbol: string;
  companyName: string;
  sectorName: string;
  date: string;
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string | null;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  tag: string;
}

const CATEGORY_TABS: Array<{ id: 'ALL' | IssuerFeedItem['category']; label: string }> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'DISCLOSURE_EVENT', label: 'Berita & Sinyal' },
  { id: 'CORPORATE_ACTION', label: 'Aksi Korporasi' },
  { id: 'NARRATIVE', label: 'Narasi Manajemen' },
];

export function IssuerIntelligenceFeedPanel({
  title = 'Berita, Keterbukaan & Aksi Korporasi BEI',
  subtitle = 'Data hasil pengayaan lintas modul — terhubung langsung ke Ruang Riset & Eksekusi Transaksi.',
  symbols,
  limit = 12,
  compact = false,
  sourceLabel = 'Feed Intelijen Emiten',
}: {
  title?: string;
  subtitle?: string;
  /** Optional ticker allow-list (e.g. active portfolio holdings). */
  symbols?: string[];
  limit?: number;
  compact?: boolean;
  sourceLabel?: string;
}) {
  const { apiFetch } = useTerminal();
  const [category, setCategory] = useState<'ALL' | IssuerFeedItem['category']>('ALL');
  const [items, setItems] = useState<IssuerFeedItem[]>([]);
  const [loading, setLoading] = useState(false);

  const symbolsKey = useMemo(() => {
    if (!symbols || symbols.length === 0) return '';
    return Array.from(new Set(symbols.map((s) => s.toUpperCase()))).sort().join(',');
  }, [symbols]);

  const loadFeed = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        limit: String(limit),
        category,
      });
      if (symbolsKey) qs.set('symbols', symbolsKey);
      const data = await apiFetch<{ success?: boolean; items?: IssuerFeedItem[] }>(
        `/api/market/intelligence-feed?${qs.toString()}`
      );
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, symbolsKey, limit]);

  return (
    <section
      className="wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden"
      data-testid="issuer-intelligence-feed-panel"
    >
      <div className="px-3.5 lg:px-4 py-2.5 border-b border-[var(--wt-border)]/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2 bg-[var(--wt-elevated)]/30">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Newspaper className="w-3.5 h-3.5 text-[var(--wt-blue-text)] shrink-0" />
            <h3 className="font-heading text-[13px] font-semibold text-[var(--wt-text)] truncate">{title}</h3>
            {symbolsKey && (
              <span className="text-[10px] font-mono text-[var(--wt-muted)] shrink-0">
                · {symbolsKey.split(',').length} emiten
              </span>
            )}
          </div>
          {!compact && <p className="text-[11px] text-[var(--wt-muted)] mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="wt-segmented">
            {CATEGORY_TABS.map((t) => {
              const active = category === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCategory(t.id)}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium whitespace-nowrap transition-colors wt-press ${
                    active
                      ? 'bg-[var(--wt-blue-fill)] text-white'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void loadFeed()}
            disabled={loading}
            aria-label="Segarkan berita emiten"
            className="wt-btn-secondary lg:!h-7 lg:text-[11px] wt-press"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </button>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="p-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-lg wt-skeleton-shimmer" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-[var(--wt-muted)]">
          Belum ada berita, keterbukaan, atau aksi korporasi yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 p-3">
          {items.map((item) => {
            const toneDot =
              item.polarity === 'POSITIVE'
                ? 'bg-[var(--wt-positive)]'
                : item.polarity === 'NEGATIVE'
                  ? 'bg-[var(--wt-negative)]'
                  : 'bg-[var(--wt-muted)]';
            const CategoryIcon =
              item.category === 'CORPORATE_ACTION'
                ? CalendarDays
                : item.category === 'NARRATIVE'
                  ? Megaphone
                  : Building2;

            return (
              <article
                key={item.id}
                className="wt-bento-tile wt-card-interactive p-3 flex flex-col justify-between gap-2 min-w-0"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${toneDot}`} aria-hidden="true" />
                      <Link
                        to={`/equity-research/workspace?symbol=${encodeURIComponent(item.symbol)}`}
                        className="font-mono text-[11.5px] font-bold text-[var(--wt-blue-text)] hover:underline shrink-0"
                      >
                        {item.symbol}
                      </Link>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--wt-muted)] truncate">
                        <CategoryIcon className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{item.tag}</span>
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-[10px] text-[var(--wt-muted)] shrink-0">
                      {item.date}
                    </span>
                  </div>

                  <h4 className="text-[11.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                    {item.title}
                  </h4>

                  {item.summary && (
                    <p className="text-[10.5px] text-[var(--wt-muted)] leading-snug line-clamp-2">
                      {item.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--wt-border)]/60 text-[10.5px]">
                  <span className="text-[var(--wt-muted)] truncate max-w-[48%]" title={item.sourceName}>
                    {item.sourceUrl ? (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 hover:text-[var(--wt-text)] hover:underline truncate"
                      >
                        <span className="truncate">{item.sourceName}</span>
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      </a>
                    ) : (
                      item.sourceName
                    )}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openQuickTrade({
                          symbol: item.symbol,
                          type: 'BUY',
                          notes: `[${sourceLabel}] ${item.title} (${item.date})`,
                          sourceLabel: `${sourceLabel} · ${item.symbol}`,
                        })
                      }
                      className="inline-flex items-center gap-1 font-medium text-[var(--wt-positive)] hover:underline wt-press"
                    >
                      <ShoppingCart className="w-3 h-3" />
                      <span>Transaksi</span>
                    </button>
                    <Link
                      to={`/equity-research/corporate-thesis?symbol=${encodeURIComponent(item.symbol)}`}
                      className="inline-flex items-center gap-0.5 font-medium text-[var(--wt-blue-text)] hover:underline"
                    >
                      <span>Riset</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
