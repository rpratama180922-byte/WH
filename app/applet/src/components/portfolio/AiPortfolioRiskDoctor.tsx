import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, Activity, CheckCircle2, AlertTriangle, Cpu, ArrowUpRight, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';

interface PortfolioHolding {
  symbol: string;
  name: string;
  shares: number;
  avgPrice: number;
  currentPrice: number;
  sector: string;
}

const MOCK_HOLDINGS: PortfolioHolding[] = [
  { symbol: 'BBCA', name: 'Bank Central Asia Tbk.', shares: 15000, avgPrice: 9400, currentPrice: 10150, sector: 'Banking' },
  { symbol: 'BBRI', name: 'Bank Rakyat Indonesia Tbk.', shares: 25000, avgPrice: 4800, currentPrice: 4950, sector: 'Banking' },
  { symbol: 'ASII', name: 'Astra International Tbk.', shares: 10000, avgPrice: 5100, currentPrice: 4920, sector: 'Automotive' },
  { symbol: 'ADRO', name: 'Adaro Energy Indonesia Tbk.', shares: 12000, avgPrice: 2850, currentPrice: 3100, sector: 'Energy' },
  { symbol: 'TLKM', name: 'Telkom Indonesia (Persero) Tbk.', shares: 20000, avgPrice: 3900, currentPrice: 3820, sector: 'Telecommunication' },
];

export const AiPortfolioRiskDoctor: React.FC = () => {
  const [analyzing, setAnalyzing] = useState(false);
  const [score, setScore] = useState(82);
  const [prescriptions, setPrescriptions] = useState([
    { id: 1, title: 'Banking Sector Concentration High', severity: 'warning', detail: 'Over 48% of total portfolio value is concentrated in Banking (BBCA, BBRI). Consider rebalancing into Consumer or Infrastructure.', impact: 'Medium Risk' },
    { id: 2, title: 'Energy Cyclical Exposure Optimal', severity: 'success', detail: 'Adaro Energy (ADRO) allocation provides strong cash flow dividend cushion during commodity bull cycles.', impact: 'Positive Yield' },
    { id: 3, title: 'Cash Drag Efficiency Check', severity: 'info', detail: 'Current uninvested cash buffer stands at 14.2%, well positioned for upcoming dividend reinvestment sweeps.', impact: 'Liquidity Healthy' },
  ]);

  const runDiagnosis = () => {
    setAnalyzing(true);
    setTimeout(() => {
      setAnalyzing(false);
      setScore(Math.floor(80 + Math.random() * 12));
    }, 1200);
  };

  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#1e2637]">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Cpu className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              AI Portfolio Risk Doctor & Health Diagnosis
              <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">v3.4 Active</span>
            </h3>
            <p className="text-xs text-slate-400">Real-time portfolio diagnostic engine scanning BEI concentration, volatility, and dividend health</p>
          </div>
        </div>
        <button
          onClick={runDiagnosis}
          disabled={analyzing}
          className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-medium shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
          <span>{analyzing ? 'Running Deep Scan...' : 'Re-run AI Diagnosis'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Portfolio Health Score</div>
            <div className="text-4xl font-bold font-mono text-emerald-400 flex items-baseline gap-2">
              {score}<span className="text-lg text-slate-400">/100</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#232d3f] flex items-center justify-between text-xs text-slate-300">
            <span>Status: <strong className="text-emerald-400">Robust & Resilient</strong></span>
            <Sparkles className="w-4 h-4 text-cyan-400" />
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Value at Risk (VaR 95%)</div>
            <div className="text-2xl font-bold font-mono text-amber-400">Rp 4.280.000</div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#232d3f] flex items-center justify-between text-xs text-slate-300">
            <span>Daily Volatility: <strong className="text-amber-400">1.14%</strong></span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Projected Annual Dividend</div>
            <div className="text-2xl font-bold font-mono text-cyan-400">Rp 18.650.000</div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#232d3f] flex items-center justify-between text-xs text-slate-300">
            <span>Portfolio Yield: <strong className="text-cyan-400">5.42%</strong></span>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">AI Prescriptions & Risk Recommendations</h4>
        {prescriptions.map((item) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-xl border flex items-start space-x-4 ${
              item.severity === 'warning'
                ? 'bg-amber-500/5 border-amber-500/30 text-amber-200'
                : item.severity === 'success'
                ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-200'
                : 'bg-blue-500/5 border-blue-500/30 text-blue-200'
            }`}
          >
            <div className="mt-0.5">
              {item.severity === 'warning' ? (
                <AlertTriangle className="w-5 h-5 text-amber-400" />
              ) : item.severity === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-blue-400" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h5 className="font-semibold text-white">{item.title}</h5>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-black/30 border border-white/10">
                  {item.impact}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.detail}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
