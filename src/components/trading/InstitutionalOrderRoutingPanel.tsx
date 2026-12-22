import React, { useMemo, useState } from 'react';
import { Network, Send, ShoppingCart } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';

interface OrderRoute {
  id: string;
  algorithm: 'VWAP' | 'TWAP' | 'Iceberg' | 'Implementation Shortfall';
  symbol: string;
  lots: number;
  estValueIdr: number;
  status: 'DIRUTEKAN' | 'EKSEKUSI' | 'SELESAI';
  slippageEst: string;
  executionQuality: string;
}

export const InstitutionalOrderRoutingPanel: React.FC = () => {
  const { stocks } = useTerminal();
  const [symbol, setSymbol] = useState('BBCA');
  const [lots, setLots] = useState(250);
  const [algo, setAlgo] = useState<OrderRoute['algorithm']>('VWAP');
  const [orders, setOrders] = useState<OrderRoute[]>([
    {
      id: 'ORD-9821',
      algorithm: 'VWAP',
      symbol: 'BBCA',
      lots: 500,
      estValueIdr: 500 * 100 * 10000,
      status: 'SELESAI',
      slippageEst: '0,04%',
      executionQuality: '99,2% Benchmark',
    },
    {
      id: 'ORD-9822',
      algorithm: 'Iceberg',
      symbol: 'BBRI',
      lots: 1000,
      estValueIdr: 1000 * 100 * 4800,
      status: 'EKSEKUSI',
      slippageEst: '0,02%',
      executionQuality: '99,8% Benchmark',
    },
  ]);

  const selectedStock = useMemo(
    () => stocks.find((s) => s.symbol === symbol.toUpperCase()) ?? stocks[0] ?? null,
    [stocks, symbol]
  );

  const estimatedOrderValue = (selectedStock?.close ?? 5000) * Math.max(1, lots) * 100;
  const advSharePct =
    selectedStock && selectedStock.tradingValue > 0
      ? (estimatedOrderValue / selectedStock.tradingValue) * 100
      : 0.45;
  const estimatedSlippage =
    algo === 'Iceberg'
      ? Math.max(0.01, advSharePct * 0.03).toFixed(2)
      : algo === 'VWAP'
        ? Math.max(0.02, advSharePct * 0.05).toFixed(2)
        : Math.max(0.03, advSharePct * 0.07).toFixed(2);

  const handleRouteOrder = () => {
    const cleanLots = Math.max(1, Math.round(lots));
    const newOrd: OrderRoute = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      algorithm: algo,
      symbol: symbol.toUpperCase(),
      lots: cleanLots,
      estValueIdr: estimatedOrderValue,
      status: 'DIRUTEKAN',
      slippageEst: `${estimatedSlippage}%`,
      executionQuality: `${Math.max(96, 100 - Number(estimatedSlippage) * 8).toFixed(1)}% Benchmark`,
    };
    setOrders((prev) => [newOrd, ...prev]);
  };

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Network className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Simulator Rute Order Institusional &amp; TCA</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono border border-[var(--wt-blue-text)]/25">
                Algoritma Eksekusi BEI
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Simulasi pemecahan order blok via VWAP, TWAP, dan Iceberg dengan estimasi dampak likuiditas pasar BEI (satuan lot).
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="wt-bento-tile p-3.5 space-y-3 lg:col-span-1">
          <h4 className="text-[11px] font-semibold text-[var(--wt-muted)] uppercase tracking-wider">
            Konfigurasi Rute Order
          </h4>
          <div>
            <label className="block text-[11px] text-[var(--wt-muted)] mb-1">Emiten BEI</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="wt-input !h-8 !py-0 !px-2.5 !text-xs font-mono"
            >
              {(stocks.length > 0 ? stocks.slice(0, 80) : [{ symbol: 'BBCA', name: 'Bank Central Asia Tbk.' }]).map(
                (s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.name}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--wt-muted)] mb-1">
              Volume Order (Lot · 1 lot = 100 lbr)
            </label>
            <input
              type="number"
              min={1}
              value={lots}
              onChange={(e) => setLots(Math.max(1, Number(e.target.value) || 1))}
              className="wt-input !h-8 !px-2.5 !text-xs font-mono tabular-nums"
            />
            <div className="text-[10.5px] text-[var(--wt-muted)] mt-1 font-mono tabular-nums">
              Nilai Estimasi: <strong className="text-[var(--wt-text)]">{formatIDR(estimatedOrderValue)}</strong> ·
              Porsi ADV: {advSharePct.toFixed(2)}%
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--wt-muted)] mb-1">Algoritma Eksekusi</label>
            <select
              value={algo}
              onChange={(e) => setAlgo(e.target.value as OrderRoute['algorithm'])}
              className="wt-input !h-8 !py-0 !px-2.5 !text-xs"
            >
              <option value="VWAP">VWAP (Volume Weighted Average Price)</option>
              <option value="TWAP">TWAP (Time Weighted Average Price)</option>
              <option value="Iceberg">Iceberg (Perisai Likuiditas Tersembunyi)</option>
              <option value="Implementation Shortfall">Implementation Shortfall</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleRouteOrder}
              className="wt-btn-primary !h-8 !text-xs justify-center"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Simulasi Rute</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openQuickTrade({
                  symbol: symbol.toUpperCase(),
                  type: 'BUY',
                  lots: Math.max(1, Math.round(lots)),
                  notes: `Rute Institusional ${algo} · Est. slippage ${estimatedSlippage}%`,
                  sourceLabel: `TCA Router · ${algo}`,
                })
              }
              className="wt-btn-secondary !h-8 !text-xs justify-center"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Catat Ledger</span>
            </button>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 lg:col-span-2 space-y-2.5">
          <h4 className="text-[11px] font-semibold text-[var(--wt-muted)] uppercase tracking-wider">
            Antrean Eksekusi &amp; Transaction Cost Analysis (TCA)
          </h4>
          <div className="space-y-2">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="p-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-9 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] font-mono font-bold shrink-0">
                    {ord.symbol}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--wt-text)] truncate">
                      {ord.algorithm} · {ord.lots.toLocaleString('id-ID')} lot ({formatIDR(ord.estValueIdr)})
                    </div>
                    <div className="text-[10.5px] text-[var(--wt-muted)] font-mono">
                      ID: {ord.id} · Est. Slippage: {ord.slippageEst}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                      ord.status === 'SELESAI'
                        ? 'bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] border-[var(--wt-positive)]/35'
                        : 'bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] border-[var(--wt-blue-text)]/30'
                    }`}
                  >
                    {ord.status}
                  </span>
                  <div className="text-[10.5px] text-[var(--wt-muted)] mt-1 font-mono">
                    {ord.executionQuality}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
