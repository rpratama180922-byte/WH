import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutGrid, Eye, EyeOff, GripVertical, Settings2, RotateCcw, Check } from 'lucide-react';

interface WidgetConfig {
  id: string;
  title: string;
  enabled: boolean;
  category: string;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'ihsg_ticker', title: 'IHSG Live Ticker & Market Pulse', enabled: true, category: 'Macro' },
  { id: 'portfolio_summary', title: 'Portfolio Summary & Asset Allocation', enabled: true, category: 'Portfolio' },
  { id: 'ai_risk_doctor', title: 'AI Portfolio Risk Doctor', enabled: true, category: 'Portfolio' },
  { id: 'issuer_intelligence', title: 'Issuer Disclosures & Corporate Actions Feed', enabled: true, category: 'Research' },
  { id: 'esg_matrix', title: 'ESG & Carbon Footprint Matrix', enabled: true, category: 'Research' },
  { id: 'quick_trade_widget', title: 'One-Screen Quick Trade Ticket', enabled: true, category: 'Execution' },
];

export const CustomizableWidgets: React.FC<{
  widgets: WidgetConfig[];
  onToggle: (id: string) => void;
  onReorder: (newWidgets: WidgetConfig[]) => void;
}> = ({ widgets, onToggle, onReorder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localWidgets, setLocalWidgets] = useState<WidgetConfig[]>(widgets);

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const updated = [...localWidgets];
    const temp = updated[index];
    updated[index] = updated[index - 1];
    updated[index - 1] = temp;
    setLocalWidgets(updated);
    onReorder(updated);
  };

  const handleMoveDown = (index: number) => {
    if (index === localWidgets.length - 1) return;
    const updated = [...localWidgets];
    const temp = updated[index];
    updated[index] = updated[index + 1];
    updated[index + 1] = temp;
    setLocalWidgets(updated);
    onReorder(updated);
  };

  return (
    <div className="relative inline-block text-left">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-3 py-1.5 bg-[#171e29] border border-[#232d3f] hover:border-cyan-500/50 rounded-lg text-xs font-medium text-slate-300 transition-all"
      >
        <LayoutGrid className="w-4 h-4 text-cyan-400" />
        <span>Customize Widgets</span>
        <Settings2 className="w-3.5 h-3.5 text-slate-400" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute right-0 mt-2 w-80 bg-[#12161f] border border-[#1e2637] rounded-xl shadow-2xl z-50 p-4 text-[#f1f5f9]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1e2637] mb-3">
              <div className="flex items-center space-x-2">
                <LayoutGrid className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-white">Dashboard Layout</span>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Done
              </button>
            </div>

            <p className="text-[11px] text-slate-400 mb-3">Toggle visibility or reorder modular widgets on your command center workspace.</p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {localWidgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between p-2.5 bg-[#171e29] border border-[#232d3f] rounded-lg text-xs"
                >
                  <div className="flex items-center space-x-2 overflow-hidden">
                    <GripVertical className="w-3.5 h-3.5 text-slate-500 flex-shrink-0 cursor-grab" />
                    <span className="truncate text-slate-200 font-medium">{w.title}</span>
                  </div>
                  <div className="flex items-center space-x-1 flex-shrink-0">
                    <button
                      onClick={() => handleMoveUp(idx)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      title="Move up"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => handleMoveDown(idx)}
                      disabled={idx === localWidgets.length - 1}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      title="Move down"
                    >
                      ▼
                    </button>
                    <button
                      onClick={() => {
                        onToggle(w.id);
                        setLocalWidgets(
                          localWidgets.map((item) => (item.id === w.id ? { ...item, enabled: !item.enabled } : item))
                        );
                      }}
                      className={`p-1.5 rounded ${w.enabled ? 'bg-cyan-500/20 text-cyan-400' : 'bg-slate-800 text-slate-500'}`}
                      title={w.enabled ? 'Hide widget' : 'Show widget'}
                    >
                      {w.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
