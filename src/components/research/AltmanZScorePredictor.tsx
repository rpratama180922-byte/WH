import React from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, CheckCircle2, AlertTriangle, Activity } from 'lucide-react';

interface AltmanCompany {
  symbol: string;
  name: string;
  zScore: number;
  zone: 'Safe Zone' | 'Grey Zone' | 'Distress Zone';
  workingCapitalRatio: number;
  retainedEarningsRatio: number;
  ebitRatio: number;
  marketValRatio: number;
}

const MOCK_ALTMAN: AltmanCompany[] = [
  { symbol: 'BBCA', name: 'Bank Central Asia Tbk.', zScore: 4.12, zone: 'Safe Zone', workingCapitalRatio: 0.35, retainedEarningsRatio: 0.48, ebitRatio: 0.22, marketValRatio: 3.10 },
  { symbol: 'BBRI', name: 'Bank Rakyat Indonesia Tbk.', zScore: 3.88, zone: 'Safe Zone', workingCapitalRatio: 0.30, retainedEarningsRatio: 0.42, ebitRatio: 0.20, marketValRatio: 2.85 },
  { symbol: 'TLKM', name: 'Telkom Indonesia (Persero) Tbk.', zScore: 3.45, zone: 'Safe Zone', workingCapitalRatio: 0.25, retainedEarningsRatio: 0.38, ebitRatio: 0.18, marketValRatio: 2.40 },
  { symbol: 'ASII', name: 'Astra International Tbk.', zScore: 3.12, zone: 'Safe Zone', workingCapitalRatio: 0.22, retainedEarningsRatio: 0.35, ebitRatio: 0.15, marketValRatio: 2.10 },
  { symbol: 'ADRO', name: 'Adaro Energy Indonesia Tbk.', zScore: 2.85, zone: 'Grey Zone', workingCapitalRatio: 0.18, retainedEarningsRatio: 0.28, ebitRatio: 0.16, marketValRatio: 1.85 },
];

export const AltmanZScorePredictor: React.FC = () => {
  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#1e2637]">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              Credit Risk & Bankruptcy Altman Z-Score Predictor
              <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">Financial Distress Model</span>
            </h3>
            <p className="text-xs text-slate-400">Evaluate solvency and bankruptcy probability for BEI issuers using Altman Z-Score (Z &gt; 2.99 Safe, 1.81-2.99 Grey, &lt; 1.81 Distress)</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Safe Zone Issuers</div>
            <div className="text-2xl font-bold font-mono text-emerald-400">92% <span className="text-xs text-slate-400 font-sans">of Coverage</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Average Z-Score</div>
            <div className="text-2xl font-bold font-mono text-amber-400">3.48 <span className="text-xs text-slate-400 font-sans">Robust Solvency</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Default Probability (1Yr)</div>
            <div className="text-2xl font-bold font-mono text-cyan-400">&lt; 0.1% <span className="text-xs text-slate-400 font-sans">Very Low</span></div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#1e2637] text-slate-400">
              <th className="py-3 px-4 font-medium">Issuer</th>
              <th className="py-3 px-4 font-medium text-center">Altman Z-Score</th>
              <th className="py-3 px-4 font-medium text-center">Working Capital / Assets</th>
              <th className="py-3 px-4 font-medium text-center">Retained Earnings / Assets</th>
              <th className="py-3 px-4 font-medium text-center">EBIT / Assets</th>
              <th className="py-3 px-4 font-medium text-right">Solvency Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e2637]">
            {MOCK_ALTMAN.map((item) => (
              <motion.tr key={item.symbol} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-[#171e29]/50 transition-colors">
                <td className="py-3 px-4 font-mono">
                  <div className="font-semibold text-white">{item.symbol}</div>
                  <div className="text-[10px] text-slate-400">{item.name}</div>
                </td>
                <td className="py-3 px-4 text-center font-mono font-bold text-cyan-400">{item.zScore}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.workingCapitalRatio}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.retainedEarningsRatio}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.ebitRatio}</td>
                <td className="py-3 px-4 text-right">
                  <span className={`px-2 py-1 rounded font-mono text-[10px] font-bold ${
                    item.zone === 'Safe Zone' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    {item.zone}
                  </span>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
