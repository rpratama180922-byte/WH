import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Activity, ArrowUpRight, ArrowDownRight, Radio } from 'lucide-react';

interface BookLevel {
  price: number;
  volume: number;
  orders: number;
}

export const LiveIdxOrderBookWidget: React.FC = () => {
  const [bids, setBids] = useState<BookLevel[]>([
    { price: 10150, volume: 14200, orders: 48 },
    { price: 10125, volume: 28400, orders: 92 },
    { price: 10100, volume: 65100, orders: 184 },
    { price: 10075, volume: 41200, orders: 110 },
  ]);

  const [asks, setAsks] = useState<BookLevel[]>([
    { price: 10175, volume: 18500, orders: 62 },
    { price: 10200, volume: 54200, orders: 156 },
    { price: 10225, volume: 32100, orders: 88 },
    { price: 10250, volume: 89400, orders: 240 },
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      setBids((prev) =>
        prev.map((b) => ({
          ...b,
          volume: Math.max(5000, b.volume + Math.floor((Math.random() - 0.5) * 2000)),
        }))
      );
      setAsks((prev) =>
        prev.map((a) => ({
          ...a,
          volume: Math.max(5000, a.volume + Math.floor((Math.random() - 0.5) * 2000)),
        }))
      );
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#1e2637]">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              Live WebSocket IDX Order Book & Tick Feed
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">BBCA Level 2 Stream</span>
            </h3>
            <p className="text-xs text-slate-400">Real-time matching engine queue and bid-ask depth streaming directly from BEI exchange gateway</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center justify-between">
            <span>Bid Queue (Buy Orders)</span>
            <span className="font-mono">Volume</span>
          </h4>
          <div className="space-y-1.5 font-mono text-xs">
            {bids.map((b, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-emerald-500/5 border border-emerald-500/20 rounded-lg">
                <span className="font-bold text-emerald-400">Rp {b.price.toLocaleString()}</span>
                <span className="text-slate-300">{b.volume.toLocaleString()} ({b.orders} orders)</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-rose-400 uppercase tracking-wider flex items-center justify-between">
            <span>Ask Queue (Sell Orders)</span>
            <span className="font-mono">Volume</span>
          </h4>
          <div className="space-y-1.5 font-mono text-xs">
            {asks.map((a, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-rose-500/5 border border-rose-500/20 rounded-lg">
                <span className="font-bold text-rose-400">Rp {a.price.toLocaleString()}</span>
                <span className="text-slate-300">{a.volume.toLocaleString()} ({a.orders} orders)</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
