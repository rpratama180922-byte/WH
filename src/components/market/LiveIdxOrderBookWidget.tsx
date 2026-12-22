import React, { useEffect, useMemo, useState } from 'react';
import { Radio } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';

interface BookLevel {
  price: number;
  lots: number;
  orders: number;
}

function getIdxTickSize(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

export const LiveIdxOrderBookWidget: React.FC = () => {
  const { stocks, realtimeConnected } = useTerminal();
  const [symbol, setSymbol] = useState('BBCA');
  const [jitterTick, setJitterTick] = useState(0);

  const activeStock = useMemo(
    () => stocks.find((s) => s.symbol === symbol) ?? stocks[0] ?? null,
    [stocks, symbol]
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJitterTick((t) => (t + 1) % 100);
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  const { bids, asks, tickSize } = useMemo(() => {
    const refPrice = activeStock?.close && activeStock.close > 0 ? activeStock.close : 9500;
    const tick = getIdxTickSize(refPrice);
    const baseLots = Math.max(250, Math.round(((activeStock?.volume ?? 15_000_000) / 100) * 0.004));

    const bidLevels: BookLevel[] = [0, 1, 2, 3].map((idx) => {
      const wave = ((jitterTick + idx * 7) % 11) - 5;
      return {
        price: Math.max(tick, refPrice - idx * tick),
        lots: Math.max(50, Math.round(baseLots * (1 + idx * 0.35) + wave * 35)),
        orders: 28 + idx * 19 + Math.abs(wave),
      };
    });

    const askLevels: BookLevel[] = [1, 2, 3, 4].map((idx) => {
      const wave = ((jitterTick + idx * 5) % 9) - 4;
      return {
        price: refPrice + idx * tick,
        lots: Math.max(50, Math.round(baseLots * (0.9 + idx * 0.3) + wave * 30)),
        orders: 24 + idx * 16 + Math.abs(wave),
      };
    });

    return { bids: bidLevels, asks: askLevels, tickSize: tick };
  }, [activeStock, jitterTick]);

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-positive)]/12 border border-[var(--wt-positive)]/35 flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <Radio className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Kedalaman Order Book BEI (Level 2)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] font-mono border border-[var(--wt-positive)]/30">
                {activeStock?.symbol ?? symbol} · Fraksi Rp {tickSize}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-elevated)] text-[var(--wt-muted)] font-mono border border-[var(--wt-border)]">
                {realtimeConnected ? 'WebSocket Aktif' : 'Sinkronisasi Periodik'}
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Simulasi antrean Bid &amp; Offer berdasarkan harga terakhir dan aturan fraksi tick resmi Bursa Efek Indonesia.
            </p>
          </div>
        </div>

        {stocks.length > 0 && (
          <select
            value={activeStock?.symbol ?? symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="wt-input !h-7 !py-0 !px-2 !text-[11px] font-mono w-full sm:w-44"
            aria-label="Pilih emiten order book"
          >
            {stocks.slice(0, 60).map((s) => (
              <option key={s.symbol} value={s.symbol}>
                {s.symbol} — Rp {s.close.toLocaleString('id-ID')}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-semibold text-[var(--wt-positive)] uppercase tracking-wider flex items-center justify-between">
            <span>Antrean Bid (Beli)</span>
            <span className="font-mono">Volume (Lot)</span>
          </h4>
          <div className="space-y-1.5 font-mono text-xs tabular-nums">
            {bids.map((b, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--wt-positive)]/25 bg-[var(--wt-positive)]/8"
              >
                <span className="font-bold text-[var(--wt-positive)]">
                  Rp {b.price.toLocaleString('id-ID')}
                </span>
                <span className="text-[var(--wt-text)]">
                  {b.lots.toLocaleString('id-ID')} lot{' '}
                  <span className="text-[var(--wt-muted)]">({b.orders} ord)</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-[11px] font-semibold text-[var(--wt-negative)] uppercase tracking-wider flex items-center justify-between">
            <span>Antrean Offer (Jual)</span>
            <span className="font-mono">Volume (Lot)</span>
          </h4>
          <div className="space-y-1.5 font-mono text-xs tabular-nums">
            {asks.map((a, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--wt-negative)]/25 bg-[var(--wt-negative)]/8"
              >
                <span className="font-bold text-[var(--wt-negative)]">
                  Rp {a.price.toLocaleString('id-ID')}
                </span>
                <span className="text-[var(--wt-text)]">
                  {a.lots.toLocaleString('id-ID')} lot{' '}
                  <span className="text-[var(--wt-muted)]">({a.orders} ord)</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
