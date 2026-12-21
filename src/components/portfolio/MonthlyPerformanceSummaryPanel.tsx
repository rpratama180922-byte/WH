import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ShoppingCart, TrendingDown, TrendingUp } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatMonthKey(key: string): string {
  const [y, m] = key.split('-');
  const mIdx = Number(m) - 1;
  if (!Number.isFinite(mIdx) || mIdx < 0 || mIdx > 11) return key;
  return `${MONTH_NAMES[mIdx]} ${y.slice(2)}`;
}

function formatSignedCompactIDR(val: number): string {
  if (val > 0) return `+${formatCompactIDR(val)}`;
  return formatCompactIDR(val);
}

export function MonthlyPerformanceSummaryPanel() {
  const { activePortfolio } = useTerminal();

  const data = useMemo(() => {
    if (!activePortfolio) return null;
    const summary = activePortfolio.summary;
    const txs = activePortfolio.transactions ?? [];

    const unrealized = summary.unrealizedPnl ?? 0;
    const realized = summary.realizedPnl ?? 0;
    const passive = (summary.dividendIncome ?? 0) + (summary.interestIncome ?? 0);
    const costs = -(summary.totalFeesAndTaxes ?? 0);
    const netTotal = unrealized + realized + passive + costs;

    const drivers = [
      { label: 'Unrealized P/L', value: unrealized, color: unrealized >= 0 ? 'var(--wt-positive)' : 'var(--wt-negative)' },
      { label: 'Realized P/L', value: realized, color: realized >= 0 ? '#2E8CA3' : 'var(--wt-negative)' },
      { label: 'Dividen & Bunga', value: passive, color: 'var(--wt-gold)' },
      { label: 'Biaya & Pajak', value: costs, color: 'var(--wt-muted)' },
    ];
    const maxAbsDriver = Math.max(1, ...drivers.map((d) => Math.abs(d.value)));

    // Per-holding total contribution (unrealized + realized + dividends)
    const contributions = summary.holdings
      .map((h) => ({
        symbol: h.symbol,
        sectorName: h.sectorName || 'Lainnya',
        totalPnl: (h.unrealizedPnl ?? 0) + (h.realizedPnl ?? 0) + (h.dividendReceived ?? 0),
        returnPct: h.unrealizedPnlPct ?? 0,
        weightPct: h.weightPct ?? 0,
      }))
      .sort((a, b) => b.totalPnl - a.totalPnl);

    const topGainers = contributions.filter((c) => c.totalPnl > 0).slice(0, 3);
    const topLaggards = contributions
      .filter((c) => c.totalPnl < 0)
      .sort((a, b) => a.totalPnl - b.totalPnl)
      .slice(0, 3);

    // Sector profit attribution
    const sectorMap = new Map<string, { sector: string; pnl: number; weightPct: number }>();
    for (const c of contributions) {
      const cur = sectorMap.get(c.sectorName) ?? { sector: c.sectorName, pnl: 0, weightPct: 0 };
      cur.pnl += c.totalPnl;
      cur.weightPct += c.weightPct;
      sectorMap.set(c.sectorName, cur);
    }
    const sectors = Array.from(sectorMap.values())
      .sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl))
      .slice(0, 5);

    // Monthly cashflow & activity (last 6 active months)
    const monthBuckets = new Map<string, { month: string; buy: number; sell: number; dividend: number; count: number }>();
    for (const tx of txs) {
      const key = String(tx.txDate || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(key)) continue;
      const bucket = monthBuckets.get(key) ?? { month: key, buy: 0, sell: 0, dividend: 0, count: 0 };
      const gross = Math.max(0, (tx.units || 0) * (tx.price || 0));
      bucket.count += 1;
      if (tx.txType === 'BUY') bucket.buy += gross;
      else if (tx.txType === 'SELL') bucket.sell += gross;
      else if (tx.txType === 'DIVIDEND' || tx.txType === 'INTEREST') {
        bucket.dividend += gross > 0 ? gross : Math.max(0, tx.price || 0);
      }
      monthBuckets.set(key, bucket);
    }
    const monthly = Array.from(monthBuckets.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
    const maxMonthly = Math.max(1, ...monthly.map((m) => Math.max(m.buy, m.sell, m.dividend)));

    return {
      netTotal,
      drivers,
      maxAbsDriver,
      topGainers,
      topLaggards,
      sectors,
      monthly,
      maxMonthly,
    };
  }, [activePortfolio]);

  if (!activePortfolio || !data) return null;

  return (
    <section
      data-testid="monthly-performance-summary"
      className="wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden"
    >
      <div className="px-3.5 lg:px-4 py-2.5 border-b border-[var(--wt-border)]/80 flex flex-wrap items-center justify-between gap-2 bg-[var(--wt-elevated)]/30">
        <div>
          <div className="flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[var(--wt-blue-text)] shrink-0" />
            <h3 className="font-heading text-[13px] font-semibold text-[var(--wt-text)]">
              Evaluasi Kinerja &amp; Sumber Laba Bulanan
            </h3>
          </div>
          <p className="text-[11px] text-[var(--wt-muted)] mt-0.5">
            Rincian asal keuntungan, biaya transaksi, kontributor utama, serta ritme aktivitas 6 bulan terakhir.
          </p>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-[10px] uppercase tracking-[0.04em] text-[var(--wt-muted)]">Kontribusi Bersih</div>
          <div
            className={`text-sm font-bold ${
              data.netTotal >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
            }`}
          >
            {formatIDR(data.netTotal, true)}
          </div>
        </div>
      </div>

      <div className="p-3.5 grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {/* Column 1: Profit Sources Breakdown */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-semibold text-[var(--wt-text)]">Sumber Laba &amp; Beban</div>
          <div className="space-y-2">
            {data.drivers.map((d) => {
              const widthPct = Math.max(4, Math.min(100, (Math.abs(d.value) / data.maxAbsDriver) * 100));
              return (
                <div key={d.label} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--wt-muted)]">{d.label}</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        d.value > 0
                          ? 'text-[var(--wt-positive)]'
                          : d.value < 0
                            ? 'text-[var(--wt-negative)]'
                            : 'text-[var(--wt-muted)]'
                      }`}
                    >
                      {formatIDR(d.value, true)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${widthPct}%`, backgroundColor: d.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {data.sectors.length > 0 && (
            <div className="pt-2 border-t border-[var(--wt-border)]/70 space-y-1">
              <div className="text-[10.5px] font-semibold text-[var(--wt-muted)]">Atribusi Sektor</div>
              {data.sectors.map((sec) => (
                <div key={sec.sector} className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--wt-text)] truncate max-w-[55%]">
                    {sec.sector}{' '}
                    <span className="font-mono text-[10px] text-[var(--wt-muted)]">({sec.weightPct.toFixed(0)}%)</span>
                  </span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      sec.pnl >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                    }`}
                  >
                    {formatSignedCompactIDR(sec.pnl)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Top Contributors & Laggards */}
        <div className="space-y-2.5">
          <div>
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--wt-positive)] mb-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Penopang Laba Utama</span>
            </div>
            {data.topGainers.length === 0 ? (
              <div className="text-[11px] text-[var(--wt-muted)]">Belum ada posisi untung saat ini.</div>
            ) : (
              <div className="space-y-1.5">
                {data.topGainers.map((g) => (
                  <div
                    key={g.symbol}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <Link
                      to={`/equity-research/workspace?symbol=${encodeURIComponent(g.symbol)}`}
                      className="font-mono font-bold text-[var(--wt-text)] hover:text-[var(--wt-blue-text)] hover:underline"
                    >
                      {g.symbol}
                    </Link>
                    <div className="text-right font-mono tabular-nums">
                      <div className="font-semibold text-[var(--wt-positive)]">{formatSignedCompactIDR(g.totalPnl)}</div>
                      <div className="text-[9.5px] text-[var(--wt-muted)]">{formatPct(g.returnPct)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--wt-border)]/70">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--wt-negative)] mb-1.5">
              <TrendingDown className="w-3.5 h-3.5" />
              <span>Pemberat / Evaluasi</span>
            </div>
            {data.topLaggards.length === 0 ? (
              <div className="text-[11px] text-[var(--wt-muted)]">Tidak ada posisi rugi bersih saat ini.</div>
            ) : (
              <div className="space-y-1.5">
                {data.topLaggards.map((l) => (
                  <div
                    key={l.symbol}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/equity-research/workspace?symbol=${encodeURIComponent(l.symbol)}`}
                        className="font-mono font-bold text-[var(--wt-text)] hover:text-[var(--wt-blue-text)] hover:underline"
                      >
                        {l.symbol}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          openQuickTrade({
                            symbol: l.symbol,
                            type: 'SELL',
                            notes: `Evaluasi posisi pemberat (${formatPct(l.returnPct)})`,
                            sourceLabel: `Evaluasi Bulanan · ${l.symbol}`,
                          })
                        }
                        title={`Evaluasi jual / pangkas ${l.symbol}`}
                        className="text-[10px] text-[var(--wt-muted)] hover:text-[var(--wt-negative)] inline-flex items-center gap-0.5"
                      >
                        <ShoppingCart className="w-2.5 h-2.5" />
                        <span>Uji</span>
                      </button>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="font-semibold text-[var(--wt-negative)]">{formatSignedCompactIDR(l.totalPnl)}</div>
                      <div className="text-[9.5px] text-[var(--wt-muted)]">{formatPct(l.returnPct)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Column 3: Monthly Activity Bars */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--wt-text)]">Aktivitas 6 Bulan Terakhir</span>
            <span className="text-[10px] text-[var(--wt-muted)] font-mono">Beli · Jual · Div</span>
          </div>

          {data.monthly.length === 0 ? (
            <div className="px-3 py-6 rounded-lg border border-dashed border-[var(--wt-border)] text-center text-[11px] text-[var(--wt-muted)]">
              Belum ada histori transaksi bulanan yang tercatat pada portofolio ini.
            </div>
          ) : (
            <div className="space-y-2">
              {data.monthly.map((m) => (
                <div key={m.month} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums">
                    <span className="text-[var(--wt-text)] font-medium">
                      {formatMonthKey(m.month)}{' '}
                      <span className="text-[var(--wt-muted)]">({m.count}x)</span>
                    </span>
                    <span className="text-[var(--wt-muted)]">
                      {formatCompactIDR(m.buy + m.sell + m.dividend)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 h-2">
                    <div
                      className="h-full rounded-sm bg-[var(--wt-blue-fill)]"
                      style={{ width: `${Math.max(m.buy > 0 ? 4 : 0, (m.buy / data.maxMonthly) * 100)}%` }}
                      title={`Beli: ${formatIDR(m.buy)}`}
                    />
                    <div
                      className="h-full rounded-sm bg-[var(--wt-negative)]/80"
                      style={{ width: `${Math.max(m.sell > 0 ? 4 : 0, (m.sell / data.maxMonthly) * 100)}%` }}
                      title={`Jual: ${formatIDR(m.sell)}`}
                    />
                    <div
                      className="h-full rounded-sm bg-[var(--wt-gold)]"
                      style={{ width: `${Math.max(m.dividend > 0 ? 4 : 0, (m.dividend / data.maxMonthly) * 100)}%` }}
                      title={`Dividen & Bunga: ${formatIDR(m.dividend)}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
