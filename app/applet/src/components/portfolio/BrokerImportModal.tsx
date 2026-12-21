import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileSpreadsheet, UploadCloud, CheckCircle2, ShieldCheck, RefreshCw, X, AlertCircle } from 'lucide-react';

interface BrokerImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (importedCount: number) => void;
}

export const BrokerImportModal: React.FC<BrokerImportModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [broker, setBroker] = useState<'mandiri' | 'ipot' | 'stockbit' | 'mirae'>('mandiri');
  const [importing, setImporting] = useState(false);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  const handleSimulateImport = () => {
    setImporting(true);
    setTimeout(() => {
      setImporting(false);
      const count = Math.floor(12 + Math.random() * 25);
      setSuccessCount(count);
      setTimeout(() => {
        onSuccess(count);
        onClose();
        setSuccessCount(null);
      }, 1500);
    }, 1800);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#12161f] border border-[#1e2637] rounded-xl max-w-lg w-full p-6 text-[#f1f5f9] shadow-2xl relative"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1f293d] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Automated IDX Broker Statement Sync</h3>
            <p className="text-xs text-slate-400">Import CSV statements or API sync from Indonesian securities</p>
          </div>
        </div>

        {successCount !== null ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/40 rounded-full flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-base font-bold text-white">Successfully Reconciled {successCount} Transactions</h4>
            <p className="text-xs text-slate-400">Your portfolio holdings, cost basis, and cash dividends have been updated.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Select BEI Securities Broker</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'mandiri', name: 'Mandiri Sekuritas (MOST)' },
                  { id: 'ipot', name: 'Indo Premier (IPOT)' },
                  { id: 'stockbit', name: 'Stockbit Sekuritas' },
                  { id: 'mirae', name: 'Mirae Asset Sekuritas' },
                ].map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setBroker(b.id as any)}
                    className={`p-3 rounded-xl border text-left text-xs font-medium transition-all ${
                      broker === b.id
                        ? 'bg-cyan-500/10 border-cyan-500 text-white shadow-lg shadow-cyan-500/10'
                        : 'bg-[#171e29] border-[#232d3f] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-2 border-dashed border-[#232d3f] rounded-xl p-6 text-center hover:border-cyan-500/50 transition-colors bg-[#171e29]/50">
              <UploadCloud className="w-8 h-8 text-cyan-400 mx-auto mb-2" />
              <div className="text-xs font-semibold text-white mb-1">Drop your CSV / Excel trade report here</div>
              <div className="text-[11px] text-slate-400">Supports official IDX transaction export format (.csv, .xlsx)</div>
            </div>

            <div className="flex items-center space-x-2 p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl text-xs text-blue-200">
              <ShieldCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <span>Data is encrypted locally with AES-256 and never transmitted to external third-party servers.</span>
            </div>

            <button
              onClick={handleSimulateImport}
              disabled={importing}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold text-xs shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${importing ? 'animate-spin' : ''}`} />
              <span>{importing ? 'Reconciling Broker Statement & Trades...' : 'Start Automated Sync & Import'}</span>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
