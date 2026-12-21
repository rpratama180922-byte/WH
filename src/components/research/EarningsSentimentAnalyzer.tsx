import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Headphones, Sparkles, TrendingUp, AlertCircle, CheckCircle2, Mic, Play, Pause } from 'lucide-react';

interface EarningsCall {
  symbol: string;
  quarter: string;
  sentiment: 'Bullish' | 'Neutral' | 'Cautious';
  score: number;
  keyTakeaway: string;
  ceoTone: string;
  audioDuration: string;
}

const MOCK_CALLS: EarningsCall[] = [
  { symbol: 'BBCA', quarter: 'Q3 2026 Briefing', sentiment: 'Bullish', score: 88, keyTakeaway: 'Loan growth guidance upgraded to 11-13% YoY driven by robust corporate demand and CASA stability.', ceoTone: 'Confident & Optimistic', audioDuration: '42 min' },
  { symbol: 'BBRI', quarter: 'Q3 2026 Briefing', sentiment: 'Bullish', score: 84, keyTakeaway: 'Micro credit restructuring progressing ahead of schedule with declining NPL formation.', ceoTone: 'Steadfast & Controlled', audioDuration: '38 min' },
  { symbol: 'ADRO', quarter: 'Q3 2026 Briefing', sentiment: 'Neutral', score: 68, keyTakeaway: 'Transition towards green energy metals on track; thermal coal volume normalization expected in Q4.', ceoTone: 'Pragmatic & Realistic', audioDuration: '35 min' },
  { symbol: 'TLKM', quarter: 'Q3 2026 Briefing', sentiment: 'Bullish', score: 82, keyTakeaway: 'FMC (Fixed Mobile Convergence) synergy accelerating ARPU expansion across retail subscribers.', ceoTone: 'Visionary & Upbeat', audioDuration: '45 min' },
];

export const EarningsSentimentAnalyzer: React.FC = () => {
  const [selectedCall, setSelectedCall] = useState<EarningsCall>(MOCK_CALLS[0]);
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <div className="bg-[#12161f] border border-[#1e2637] rounded-xl p-6 text-[#f1f5f9]">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 pb-4 border-b border-[#1e2637] gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white flex items-center gap-2">
              AI Earnings Call Audio Sentiment & Transcript Analyzer
              <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">Gemini 2.5 Audio AI</span>
            </h3>
            <p className="text-xs text-slate-400">Extract management tone, Q&A sentiment, and strategic guidance from BEI quarterly calls</p>
          </div>
        </div>

        <div className="flex space-x-1 bg-[#171e29] p-1 rounded-lg border border-[#232d3f]">
          {MOCK_CALLS.map((call) => (
            <button
              key={call.symbol}
              onClick={() => setSelectedCall(call)}
              className={`px-3 py-1 rounded text-xs font-mono font-bold transition-all ${
                selectedCall.symbol === call.symbol ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              {call.symbol}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Sentiment Score</div>
            <div className="text-4xl font-bold font-mono text-emerald-400">{selectedCall.score} <span className="text-lg text-slate-400">/100</span></div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#232d3f] flex items-center justify-between text-xs text-slate-300">
            <span>Tone Rating: <strong className="text-emerald-400">{selectedCall.sentiment}</strong></span>
            <Sparkles className="w-4 h-4 text-cyan-400" />
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Management Tone Analysis</div>
            <div className="text-lg font-semibold text-white mt-1">{selectedCall.ceoTone}</div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#232d3f] flex items-center justify-between text-xs text-slate-300">
            <span>Audio Length: <strong className="text-cyan-400">{selectedCall.audioDuration}</strong></span>
            <Mic className="w-4 h-4 text-cyan-400" />
          </div>
        </div>

        <div className="bg-[#171e29] border border-[#232d3f] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Audio Briefing Player</div>
            <div className="flex items-center space-x-3 mt-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-10 h-10 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center transition-all shadow-lg shadow-cyan-600/30"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <div className="text-xs">
                <div className="font-semibold text-white">{selectedCall.symbol} {selectedCall.quarter}</div>
                <div className="text-slate-400 font-mono">{isPlaying ? 'Playing AI Summary Stream...' : 'Paused'}</div>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#232d3f] text-[10px] text-slate-400">
            Neural voice synthesis synthesized from official IDX disclosure audio
          </div>
        </div>
      </div>

      <div className="p-4 bg-[#171e29] border border-[#232d3f] rounded-xl">
        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Key Strategic Takeaway & Guidance</h4>
        <p className="text-xs text-slate-200 leading-relaxed">{selectedCall.keyTakeaway}</p>
      </div>
    </div>
  );
};
