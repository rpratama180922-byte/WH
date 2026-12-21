import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HelpCircle } from 'lucide-react';

interface ContextualAiTooltipProps {
  term: string;
  definition: string;
  formula?: string;
}

export const ContextualAiTooltip: React.FC<ContextualAiTooltipProps> = ({ term, definition, formula }) => {
  const [show, setShow] = useState(false);

  return (
    <span className="relative inline-block">
      <button
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow(!show)}
        className="inline-flex items-center space-x-1 text-cyan-400 hover:text-cyan-300 font-medium underline decoration-cyan-500/40 decoration-dotted cursor-help"
      >
        <span>{term}</span>
        <HelpCircle className="w-3 h-3" />
      </button>

      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.95 }}
            className="absolute left-0 bottom-full mb-2 w-64 p-3 bg-[#12161f] border border-[#1e2637] rounded-xl shadow-2xl z-50 text-[11px] text-slate-200"
          >
            <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
              <span>{term}</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">AI Glossary</span>
            </div>
            <p className="text-slate-300 leading-relaxed mb-1.5">{definition}</p>
            {formula && (
              <div className="font-mono text-[10px] text-cyan-400 bg-[#171e29] p-1.5 rounded border border-[#232d3f]">
                Formula: {formula}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
};
