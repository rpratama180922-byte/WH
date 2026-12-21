import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Bot, Play, Pause, Activity, ShieldCheck, TrendingUp, Cpu, Zap, AlertCircle } from 'lucide-react';

interface TradingAgent {
  id: string;
  name: string;
  strategy: string;
  status: 'RUNNING' | 'PAUSED' | 'BACKTESTING';
  winRate: number;
  totalReturn: number;
  sharpeRatio: number;
  activeSymbol: string;
}

const INITIAL_AGENTS: TradingAgent[] = [
  { id: 'agent-1', name: 'BEI BlueChip Momentum Bot', strategy: 'RSI 14 + MACD Crossover on LQ45', status: 'RUNNING', winRate: 68.4, totalReturn: 24.8, sharpeRatio: 2.14, activeSymbol: 'BBCA' },
  { id: 'agent-2', name: 'IDX Banking Mean Reversion', strategy: 'Bollinger Band Rebound (2SD)', status: 'RUNNING', winRate: 72.1, totalReturn: 19.5, sharpeRatio: 1.88, activeSymbol: 'BBRI' },
  { id: 'agent-3', name: 'Commodity Breakout Hunter', strategy: 'Volume Surge + 52-Week High Break', status: 'PAUSED', winRate: 59.2, totalReturn: 31.2, sharpeRatio: 1.45, activeSymbol: 'ADRO' },
];

export const AutonomousAgentPanel: React.FC = () => {
  const [agents, setAgents] = useState<TradingAgent[]>(INITIAL_AGENTS);

  const toggleAgentStatus = (id: string) => {
    setAgents(
      agents.map((a) =>
        a.id === id ? { ...a, status: a.status === 'RUNNING' ? 'PAUSED' : 'RUNNING' } : a
      )
    );
  };

  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 pb-4 border-b border-[#1e2637] gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Bot className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              Autonomous Algorithmic Trading Agent Engine
              <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">Qlib Multi-Agent Live</span>
            </h3>
            <p className="text-xs text-slate-400">Automated execution agents running quantitative strategies on BEI market data feeds</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping mr-1.5" />
            2 Agents Active
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Combined Strategy Return</div>
            <div className="text-2xl font-bold font-mono text-emerald-400">+25.16% <span className="text-xs text-slate-400 font-sans">YTD</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Execution Latency</div>
            <div className="text-2xl font-bold font-mono text-cyan-400">14 ms <span className="text-xs text-slate-400 font-sans">IDX Direct</span></div>
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-4 flex items-center space-x-4">
          <div className="w-12 h-12 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Risk Stop-Loss Guard</div>
            <div className="text-2xl font-bold font-mono text-purple-400">Active <span className="text-xs text-slate-400 font-sans">3.5% Max DD</span></div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Active Trading Agents</h4>
        {agents.map((agent) => (
          <motion.div
            key={agent.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-[#171e29] border border-[#232d3f] rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
          >
            <div className="flex items-start space-x-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${
                agent.status === 'RUNNING' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}>
                {agent.activeSymbol}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h5 className="font-semibold text-white text-sm">{agent.name}</h5>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    agent.status === 'RUNNING' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {agent.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{agent.strategy}</p>
              </div>
            </div>

            <div className="flex items-center space-x-6 w-full md:w-auto justify-between md:justify-end">
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase">Win Rate</div>
                <div className="font-mono text-xs font-bold text-white">{agent.winRate}%</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase">Return</div>
                <div className="font-mono text-xs font-bold text-emerald-400">+{agent.totalReturn}%</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase">Sharpe</div>
                <div className="font-mono text-xs font-bold text-cyan-400">{agent.sharpeRatio}</div>
              </div>

              <button
                onClick={() => toggleAgentStatus(agent.id)}
                className={`p-2 rounded-lg transition-all ${
                  agent.status === 'RUNNING'
                    ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30'
                }`}
                title={agent.status === 'RUNNING' ? 'Pause Agent' : 'Start Agent'}
              >
                {agent.status === 'RUNNING' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
