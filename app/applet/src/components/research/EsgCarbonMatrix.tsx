import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Leaf, ShieldCheck, Award, Factory, TrendingDown, Search } from 'lucide-react';

interface EsgCompany {
  symbol: string;
  name: string;
  sector: string;
  esgScore: number;
  environmentScore: number;
  socialScore: number;
  governanceScore: number;
  carbonIntensity: string; // tCO2e per RpM revenue
  rating: 'AAA' | 'AA' | 'A' | 'BBB';
}

const MOCK_ESG_DATA: EsgCompany[] = [
  { symbol: 'BBCA', name: 'Bank Central Asia Tbk.', sector: 'Banking', esgScore: 88, environmentScore: 85, socialScore: 90, governanceScore: 89, carbonIntensity: '0.12 Low', rating: 'AAA' },
  { symbol: 'ADRO', name: 'Adaro Energy Indonesia Tbk.', sector: 'Energy', esgScore: 62, environmentScore: 54, socialScore: 65, governanceScore: 68, carbonIntensity: '4.85 High', rating: 'BBB' },
  { symbol: 'TLKM', name: 'Telkom Indonesia (Persero) Tbk.', sector: 'Telecommunication', esgScore: 84, environmentScore: 82, socialScore: 86, governanceScore: 84, carbonIntensity: '0.45 Mod', rating: 'AA' },
  { symbol: 'ASII', name: 'Astra International Tbk.', sector: 'Automotive & Conglomerate', esgScore: 79, environmentScore: 74, socialScore: 82, governanceScore: 80, carbonIntensity: '1.20 Mod', rating: 'A' },
  { symbol: 'BBRI', name: 'Bank Rakyat Indonesia Tbk.', sector: 'Banking', esgScore: 86, environmentScore: 84, socialScore: 88, governanceScore: 85, carbonIntensity: '0.15 Low', rating: 'AAA' },
  { symbol: 'UNVR', name: 'Unilever Indonesia Tbk.', sector: 'Consumer Goods', esgScore: 91, environmentScore: 92, socialScore: 93, governanceScore: 88, carbonIntensity: '0.85 Low', rating: 'AAA' },
];

export const EsgCarbonMatrix: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPillar, setSelectedPillar] = useState<'all' | 'AAA' | 'AA' | 'A' | 'BBB'>('all');

  const filtered = MOCK_ESG_DATA.filter((item) => {
    const matchesSearch = item.symbol.toLowerCase().includes(searchTerm.toLowerCase()) || item.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRating = selectedPillar === 'all' || item.rating === selectedPillar;
    return matchesSearch && matchesRating;
  });

  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 pb-4 border-b border-[#1e2637] gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              ESG & Carbon Footprint Screening Matrix
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">IDX Green Taxonomy</span>
            </h3>
            <p className="text-xs text-slate-400">Evaluate BEI issuers across Environmental, Social, Governance pillars & carbon intensity</p>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search issuer code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#171e29] border border-[#232d3f] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex space-x-1 bg-[#171e29] p-1 rounded-lg border border-[#232d3f]">
            {(['all', 'AAA', 'AA', 'A', 'BBB'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setSelectedPillar(r)}
                className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                  selectedPillar === r ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Universe Average ESG</div>
            <div className="text-2xl font-bold font-mono text-white">79.6 <span className="text-xs text-emerald-400 font-sans">/ 100</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Factory className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Net Zero Transition Ready</div>
            <div className="text-2xl font-bold font-mono text-cyan-400">68% <span className="text-xs text-slate-400 font-sans">of Issuers</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Carbon Intensity Trend</div>
            <div className="text-2xl font-bold font-mono text-indigo-400">-4.2% <span className="text-xs text-emerald-400 font-sans">YoY</span></div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#1e2637] text-slate-400">
              <th className="py-3 px-4 font-medium">Issuer</th>
              <th className="py-3 px-4 font-medium">Sector</th>
              <th className="py-3 px-4 font-medium text-center">ESG Score</th>
              <th className="py-3 px-4 font-medium text-center">Environment</th>
              <th className="py-3 px-4 font-medium text-center">Social</th>
              <th className="py-3 px-4 font-medium text-center">Governance</th>
              <th className="py-3 px-4 font-medium text-center">Carbon Intensity</th>
              <th className="py-3 px-4 font-medium text-right">Rating</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e2637]">
            {filtered.map((item) => (
              <motion.tr key={item.symbol} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-[#171e29]/50 transition-colors">
                <td className="py-3 px-4 font-mono">
                  <div className="font-semibold text-white">{item.symbol}</div>
                  <div className="text-[10px] text-slate-400">{item.name}</div>
                </td>
                <td className="py-3 px-4 text-slate-300">{item.sector}</td>
                <td className="py-3 px-4 text-center font-mono font-bold text-emerald-400">{item.esgScore}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.environmentScore}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.socialScore}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.governanceScore}</td>
                <td className="py-3 px-4 text-center font-mono text-slate-300">{item.carbonIntensity}</td>
                <td className="py-3 px-4 text-right">
                  <span className={`px-2 py-1 rounded font-mono text-[10px] font-bold ${
                    item.rating === 'AAA' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                    item.rating === 'AA' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' :
                    item.rating === 'A' ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' :
                    'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    {item.rating}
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
