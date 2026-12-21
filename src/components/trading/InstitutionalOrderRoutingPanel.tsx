import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Network, Send, ShieldCheck, Activity, CheckCircle2, RefreshCw } from 'lucide-react';

interface OrderRoute {
  id: string;
  algorithm: 'VWAP' | 'TWAP' | 'Iceberg' | 'Implementation Shortfall';
  symbol: string;
  shares: number;
  status: 'ROUTED' | 'EXECUTING' | 'COMPLETED';
  slippageEst: string;
  executionQuality: string;
}

export const InstitutionalOrderRoutingPanel: React.FC = () => {
  const [symbol, setSymbol] = useState('BBCA');
  const [shares, setShares] = useState(25000);
  const [algo, setAlgo] = useState<'VWAP' | 'TWAP' | 'Iceberg' | 'Implementation Shortfall'>('VWAP');
  const [routing, setRouting] = useState(false);
  const [orders, setOrders] = useState<OrderRoute[]>([
    { id: 'ORD-9821', algorithm: 'VWAP', symbol: 'BBCA', shares: 50000, status: 'COMPLETED', slippageEst: '0.04%', executionQuality: '99.2% Benchmark' },
    { id: 'ORD-9822', algorithm: 'Iceberg', symbol: 'BBRI', shares: 100000, status: 'EXECUTING', slippageEst: '0.02%', executionQuality: '99.8% Benchmark' },
  ]);

  const handleRouteOrder = () => {
    setRouting(true);
    setTimeout(() => {
      setRouting(false);
      const newOrd: OrderRoute = {
        id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        algorithm: algo,
        symbol: symbol.toUpperCase(),
        shares,
        status: 'ROUTED',
        slippageEst: '0.03%',
        executionQuality: '99.5% Benchmark',
      };
      setOrders([newOrd, ...orders]);
    }, 1200);
  };

  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#1e2637]">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Network className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              Institutional Order Routing & Execution Simulator
              <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">TCA Engine v3</span>
            </h3>
            <p className="text-xs text-slate-400">Execute block orders via VWAP, TWAP, and Iceberg algorithms with transaction cost analysis (TCA)</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 space-y-4 md:col-span-1">
          <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Configure Smart Order Route</h4>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Target Symbol</label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full bg-[#12161f] border border-[#232d3f] rounded-lg px-3 py-2 text-xs text-white uppercase font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Order Volume (Shares)</label>
            <input
              type="number"
              value={shares}
              onChange={(e) => setShares(Number(e.target.value))}
              className="w-full bg-[#12161f] border border-[#232d3f] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Execution Algorithm</label>
            <select
              value={algo}
              onChange={(e) => setAlgo(e.target.value as any)}
              className="w-full bg-[#12161f] border border-[#232d3f] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="VWAP">VWAP (Volume Weighted Average Price)</option>
              <option value="TWAP">TWAP (Time Weighted Average Price)</option>
              <option value="Iceberg">Iceberg (Hidden Liquidity Shield)</option>
              <option value="Implementation Shortfall">Implementation Shortfall (Min. Delay Risk)</option>
            </select>
          </div>
          <button
            onClick={handleRouteOrder}
            disabled={routing}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-lg shadow-cyan-600/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <Send className={`w-3.5 h-3.5 ${routing ? 'animate-pulse' : ''}`} />
            <span>{routing ? 'Routing Block Order...' : 'Route Smart Order'}</span>
          </button>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 md:col-span-2 space-y-4">
          <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Active Execution Queue & TCA</h4>
          <div className="space-y-3">
            {orders.map((ord) => (
              <motion.div key={ord.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-3 bg-[#12161f] border border-[#232d3f] rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-mono font-bold">
                    {ord.symbol}
                  </div>
                  <div>
                    <div className="font-semibold text-white">{ord.algorithm} · {ord.shares.toLocaleString()} shares</div>
                    <div className="text-[10px] text-slate-400 font-mono">ID: {ord.id} · Est. Slippage: {ord.slippageEst}</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    ord.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-300'
                  }`}>
                    {ord.status}
                  </span>
                  <div className="text-[10px] text-slate-400 mt-1">{ord.executionQuality}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
