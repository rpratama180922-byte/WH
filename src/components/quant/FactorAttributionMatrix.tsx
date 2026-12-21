import React from 'react';
import { motion } from 'motion/react';
import { BarChart3, TrendingUp, ShieldCheck, Cpu } from 'lucide-react';

interface FactorMetric {
  factor: string;
  exposure: number; // -2.0 to +2.0
  tStat: number;
  contributionPct: number;
  description: string;
}

const MOCK_FACTORS: FactorMetric[] = [
  { factor: 'Market Beta (Mkt-RF)', exposure: 1.05, tStat: 14.2, contributionPct: 45.2, description: 'Sensitivity to overall BEI LQ45 market movements' },
  { factor: 'Size Premium (SMB)', exposure: -0.42, tStat: -3.8, contributionPct: -8.4, description: 'Bias towards large-cap bluechip capitalization' },
  { factor: 'Value Premium (HML)', exposure: 0.38, tStat: 4.1, contributionPct: 18.5, description: 'Exposure to high book-to-market and cash generation' },
  { factor: 'Profitability (RMW)', exposure: 0.82, tStat: 9.6, contributionPct: 28.1, description: 'Robust operating profitability and ROE margin' },
  { factor: 'Investment (CMA)', exposure: 0.15, tStat: 2.2, contributionPct: 6.6, description: 'Conservative capital expenditure discipline' },
];

export const FactorAttributionMatrix: React.FC = () => {
  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#1e2637]">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              Factor Exposure Attribution Matrix
              <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">Fama-French 5-Factor IDX</span>
            </h3>
            <p className="text-xs text-slate-400">Deconstruct portfolio return drivers across market beta, value, profitability, and investment factors</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Model R-Squared (R²)</div>
            <div className="text-2xl font-bold font-mono text-white">0.914 <span className="text-xs text-indigo-400 font-sans">High Fit</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Annualized Alpha (α)</div>
            <div className="text-2xl font-bold font-mono text-emerald-400">+4.85% <span className="text-xs text-emerald-400 font-sans">Excess</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Factor Significance</div>
            <div className="text-2xl font-bold font-mono text-cyan-400">t &gt; 2.0 <span className="text-xs text-slate-400 font-sans">Robust</span></div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#1e2637] text-slate-400">
              <th className="py-3 px-4 font-medium">Pricing Factor</th>
              <th className="py-3 px-4 font-medium">Description</th>
              <th className="py-3 px-4 font-medium text-center">Factor Exposure (β)</th>
              <th className="py-3 px-4 font-medium text-center">t-Statistic</th>
              <th className="py-3 px-4 font-medium text-right">Return Contribution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e2637]">
            {MOCK_FACTORS.map((f) => (
              <motion.tr key={f.factor} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-[#171e29]/50 transition-colors">
                <td className="py-3 px-4 font-mono font-semibold text-white">{f.factor}</td>
                <td className="py-3 px-4 text-slate-300">{f.description}</td>
                <td className="py-3 px-4 text-center font-mono font-bold text-cyan-400">{f.exposure > 0 ? `+${f.exposure}` : f.exposure}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{f.tStat}</td>
                <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">+{f.contributionPct}%</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
