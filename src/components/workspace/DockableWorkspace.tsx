import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Maximize2, Minimize2, X, LayoutGrid, ExternalLink } from 'lucide-react';

interface DockableWorkspaceProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const DockableWorkspace: React.FC<DockableWorkspaceProps> = ({ isOpen, onClose, title, children }) => {
  const [maximized, setMaximized] = useState(false);

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`fixed z-50 bg-[#12161f] border border-[#1e2637] shadow-2xl flex flex-col text-[#f1f5f9] transition-all ${
        maximized ? 'inset-4 rounded-xl' : 'bottom-6 right-6 w-[560px] h-[480px] rounded-xl'
      }`}
    >
      <div className="flex items-center justify-between px-4 py-3 bg-[#171e29] border-b border-[#1e2637] rounded-t-xl cursor-move">
        <div className="flex items-center space-x-2">
          <LayoutGrid className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-semibold text-white">{title}</span>
          <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">Dockable Window</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => setMaximized(!maximized)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-rose-500/20 hover:text-rose-300"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 p-4 overflow-y-auto">
        {children}
      </div>
    </motion.div>
  );
};
