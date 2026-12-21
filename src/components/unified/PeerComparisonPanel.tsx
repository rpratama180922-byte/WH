import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus, Scale, ShoppingCart, X } from 'lucide-react';
import { useTerminal, type StockSummary } from '../../context/TerminalContext.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';

interface PeerHeadline {
  symbol: string;
  title: string;
  date: string;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
}

interface MetricRow {
  label: string;
  getValue: (s: StockSummary) => number | null;
  format: (v: number | null) => string;
  better: 'HIGH' | 'LOW' | 'NONE';
}

const COMPARISON_ROWS: MetricRow[] = [
  {
    label: 'Harga & 1H %',
    getValue: (s) => s.changePct,
    format: (v) => (v == null ? '—' : formatPct(v)),
    better: 'HIGH',
  },
  {
    label: 'Kapitalisasi Pasar',
    getValue: (s) => s.marketCap,
    format: (v) => (v == null ? '—' : formatCompactIDR(v)),
    better: 'NONE',
  },
  {
    label: 'PER (x)',
    getValue: (s) => (s.ratios?.per != null && s.ratios.per > 0 ? s.ratios.per : null),
    format: (v) => (v == null ? '—' : `${v.toFixed(1)}x`),
    better: 'LOW',
  },
  {
    label: 'PBV (x)',
    getValue: (s) => (s.ratios?.pbv != null && s.ratios.pbv > 0 ? s.ratios.pbv : null),
    format: (v) => (v == null ? '—' : `${v.toFixed(2)}x`),
    better: 'LOW',
  },
  {
    label: 'EV / EBITDA',
    getValue: (s) => (s.ratios?.evEbitda != null && s.ratios.evEbitda > 0 ? s.ratios.evEbitda : null),
    format: (v) => (v == null ? '—' : `${v.toFixed(1)}x`),
    better: 'LOW',
  },
  {
    label: 'ROE (%)',
    getValue: (s) => s.ratios?.roePct ?? null,
    format: (v) => (v == null ? '—' : `${v.toFixed(1)}%`),
    better: 'HIGH',
  },
  {
    label: 'Net Margin (%)',
    getValue: (s) => s.ratios?.netMarginPct ?? null,
    format: (v) => (v == null ? '—' : `${v.toFixed(1)}%`),
    better: 'HIGH',
  },
  {
    label: 'DER (x)',
    getValue: (s) => s.ratios?.der ?? null,
    format: (v) => (v == null ? '—' : `${v.toFixed(2)}x`),
    better: 'LOW',
  },
  {
    label: 'Tumbuh Pendapatan',
    getValue: (s) => s.ratios?.revenueGrowthPct ?? null,
    format: (v) => (v == null ? '—' : formatPct(v)),
    better: 'HIGH',
  },
  {
    label: 'Yield Dividen',
    getValue: (s) => s.ratios?.dividendYieldPct ?? null,
    format: (v) => (v == null ? '—' : `${v.toFixed(2)}%`),
    better: 'HIGH',
  },
  {
    label: 'Momentum 20H',
    getValue: (s) => s.technicals?.momentum20dPct ?? null,
    format: (v) => (v == null ? '—' : formatPct(v)),
    better: 'HIGH',
  },
  {
    label: 'RSI (14)',
    getValue: (s) => s.technicals?.rsi14 ?? null,
    format: (v) => (v == null ? '—' : v.toFixed(1)),
    better: 'NONE',
  },
];

export function PeerComparisonPanel({
  primarySymbol,
  title = 'Perbandingan Emiten Berdampingan (Rasio, Valuasi & Berita)',
}: {
  primarySymbol?: string;
  title?: string;
}) {
  const { stocks, apiFetch } = useTerminal();
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([]);
  const [pickerValue, setPickerValue] = useState<string>('');
  const [headlines, setHeadlines] = useState<Record<string, PeerHeadline>>({});

  // Auto-seed primary symbol + up to 2 peers from the same sector
  useEffect(() => {
    if (stocks.length === 0) return;
    const baseSym = (primarySymbol || stocks[0]?.symbol || 'BBCA').toUpperCase();
    setSelectedSymbols((prev) => {
      if (prev.length >= 2 && (!primarySymbol || prev.includes(baseSym))) {
        return prev;
      }
      const baseStock = stocks.find((s) => s.symbol.toUpperCase() === baseSym);
      const sameSector = baseStock
        ? stocks
            .filter(
              (s) =>
                s.symbol.toUpperCase() !== baseSym &&
                s.sectorName === baseStock.sectorName &&
                (s.marketCap ?? 0) > 0
            )
            .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0))
            .slice(0, 2)
            .map((s) => s.symbol.toUpperCase())
        : [];
      const fallback = stocks
        .filter((s) => s.symbol.toUpperCase() !== baseSym && !sameSector.includes(s.symbol.toUpperCase()))
        .slice(0, Math.max(0, 2 - sameSector.length))
        .map((s) => s.symbol.toUpperCase());
      return [baseSym, ...sameSector, ...fallback].slice(0, 3);
    });
  }, [primarySymbol, stocks]);

  const comparedStocks = useMemo(() => {
    return selectedSymbols
      .map((sym) => stocks.find((s) => s.symbol.toUpperCase() === sym.toUpperCase()))
      .filter((s): s is StockSummary => Boolean(s));
  }, [selectedSymbols, stocks]);

  const symbolsKey = selectedSymbols.slice().sort().join(',');
  useEffect(() => {
    if (!symbolsKey) return;
    let cancelled = false;
    apiFetch<{ items?: PeerHeadline[] }>(
      `/api/market/intelligence-feed?symbols=${encodeURIComponent(symbolsKey)}&limit=24`
    )
      .then((res) => {
        if (cancelled || !Array.isArray(res?.items)) return;
        const map: Record<string, PeerHeadline> = {};
        for (const it of res.items) {
          const sym = it.symbol.toUpperCase();
          if (!map[sym]) {
            map[sym] = it;
          }
        }
        setHeadlines(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey]);

  const addSymbol = (sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setSelectedSymbols((prev) => {
      if (prev.includes(clean) || prev.length >= 4) return prev;
      return [...prev, clean];
    });
    setPickerValue('');
  };

  const removeSymbol = (sym: string) => {
    setSelectedSymbols((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s !== sym)));
  };

  const availableOptions = useMemo(() => {
    const set = new Set(selectedSymbols);
    return stocks
      .filter((s) => !set.has(s.symbol.toUpperCase()))
      .slice(0, 120);
  }, [stocks, selectedSymbols]);

  if (stocks.length === 0) return null;

  return (
    <section
      id="peer-comparison"
      data-testid="peer-comparison-panel"
      className="wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden"
    >
      <div className="px-3.5 lg:px-4 py-2.5 border-b border-[var(--wt-border)]/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2 bg-[var(--wt-elevated)]/30">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-[var(--wt-blue-text)] shrink-0" />
            <h3 className="font-heading text-[13px] font-semibold text-[var(--wt-text)]">{title}</h3>
          </div>
          <p className="text-[11px] text-[var(--wt-muted)] mt-0.5">
            Pilih hingga 4 emiten BEI untuk membandingkan valuasi, profitabilitas, momentum, serta berita terbaru dalam satu tabel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {selectedSymbols.map((sym) => (
            <span
              key={sym}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--wt-blue)]/35 bg-[var(--wt-blue-soft)] text-[11px] font-mono font-semibold text-[var(--wt-blue-text)]"
            >
              <span>{sym}</span>
              {selectedSymbols.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSymbol(sym)}
                  aria-label={`Hapus ${sym} dari perbandingan`}
                  className="hover:text-[var(--wt-negative)]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}

          {selectedSymbols.length < 4 && (
            <div className="flex items-center gap-1">
              <select
                value={pickerValue}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) addSymbol(val);
                }}
                aria-label="Tambah emiten untuk dibandingkan"
                className="wt-select !h-7 !text-[11px] font-mono min-w-[130px]"
              >
                <option value="">+ Tambah emiten</option>
                {availableOptions.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.name.slice(0, 20)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (pickerValue) addSymbol(pickerValue);
                }}
                className="sr-only"
                aria-label="Konfirmasi tambah emiten"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="wt-responsive-table-wrap">
        <table className="w-full text-left border-collapse text-[11.5px]">
          <thead className="wt-table-head">
            <tr>
              <th className="px-3 py-2 w-[170px] wt-sticky-col">Metrik</th>
              {comparedStocks.map((st) => (
                <th key={st.symbol} className="px-3 py-2 min-w-[165px]">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link
                      to={`/equity-research/workspace?symbol=${encodeURIComponent(st.symbol)}`}
                      className="font-mono text-[12.5px] font-bold text-[var(--wt-text)] hover:text-[var(--wt-blue-text)] hover:underline"
                    >
                      {st.symbol}
                    </Link>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--wt-text)]">
                      {formatIDR(st.close)}
                    </span>
                  </div>
                  <div className="text-[10px] font-normal text-[var(--wt-muted)] truncate max-w-[180px]">
                    {st.sectorName}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {COMPARISON_ROWS.map((row) => {
              const vals = comparedStocks.map((s) => row.getValue(s));
              const valid = vals.filter((v): v is number => v != null && Number.isFinite(v));
              const bestVal =
                valid.length >= 2 && row.better !== 'NONE'
                  ? row.better === 'HIGH'
                    ? Math.max(...valid)
                    : Math.min(...valid)
                  : null;

              return (
                <tr key={row.label} className="wt-table-row">
                  <td className="px-3 py-1.5 text-[11px] font-medium text-[var(--wt-muted)] wt-sticky-col">
                    {row.label}
                  </td>
                  {comparedStocks.map((st, idx) => {
                    const val = vals[idx];
                    const isBest = bestVal !== null && val !== null && Math.abs(val - bestVal) < 1e-6;
                    const isChange = row.label === 'Harga & 1H %';
                    const tone = isChange
                      ? (val ?? 0) >= 0
                        ? 'text-[var(--wt-positive)]'
                        : 'text-[var(--wt-negative)]'
                      : isBest
                        ? 'text-[var(--wt-positive)] font-bold'
                        : 'text-[var(--wt-text)]';
                    return (
                      <td
                        key={st.symbol}
                        className={`px-3 py-1.5 font-mono tabular-nums ${tone} ${
                          isBest ? 'bg-[var(--wt-positive)]/6' : ''
                        }`}
                      >
                        {row.format(val)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {/* Latest BEI news/disclosure row */}
            <tr className="wt-table-row">
              <td className="px-3 py-2 text-[11px] font-medium text-[var(--wt-muted)] align-top wt-sticky-col">
                Berita &amp; Sinyal Terkini
              </td>
              {comparedStocks.map((st) => {
                const h = headlines[st.symbol.toUpperCase()];
                const dotColor =
                  h?.polarity === 'POSITIVE'
                    ? 'bg-[var(--wt-positive)]'
                    : h?.polarity === 'NEGATIVE'
                      ? 'bg-[var(--wt-negative)]'
                      : 'bg-[var(--wt-muted)]';
                return (
                  <td key={st.symbol} className="px-3 py-2 align-top text-[10.5px] leading-snug">
                    {h ? (
                      <div className="space-y-0.5 max-w-[230px]">
                        <div className="flex items-start gap-1.5 text-[var(--wt-text)]">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1 ${dotColor}`} aria-hidden="true" />
                          <span className="line-clamp-2">{h.title}</span>
                        </div>
                        <div className="font-mono text-[9.5px] text-[var(--wt-muted)] pl-3">{h.date}</div>
                      </div>
                    ) : (
                      <span className="text-[var(--wt-muted)]">Belum ada keterbukaan terbaru</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* Direct Research & Trade Actions row */}
            <tr>
              <td className="px-3 py-2 text-[11px] font-medium text-[var(--wt-muted)] wt-sticky-col">
                Aksi Cepat
              </td>
              {comparedStocks.map((st) => (
                <td key={st.symbol} className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openQuickTrade({
                          symbol: st.symbol,
                          type: 'BUY',
                          notes: `Hasil Perbandingan Emiten (${selectedSymbols.join(' vs ')}) — pilih ${st.symbol} @ ${st.close}`,
                          sourceLabel: `Perbandingan · ${st.symbol}`,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-positive)] hover:underline wt-press"
                    >
                      <ShoppingCart className="w-3 h-3" />
                      <span>Transaksi</span>
                    </button>
                    <Link
                      to={`/equity-research/workspace?symbol=${encodeURIComponent(st.symbol)}`}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--wt-blue-text)] hover:underline"
                    >
                      <span>Riset</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
