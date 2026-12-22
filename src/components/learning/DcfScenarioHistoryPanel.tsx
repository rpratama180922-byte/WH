import React, { useState, useEffect } from 'react';
import { History, Trash2, ArrowRight, Clock } from 'lucide-react';
import type { DcfModelInputs } from '../../lib/dcfModelMath.ts';

export interface DcfHistoryItem {
  id: string;
  timestamp: number;
  label: string;
  expectedPrice: number | null;
  marketPrice: number;
  weights: { bull: number; base: number; bear: number };
  inputs: DcfModelInputs;
}

const HISTORY_STORAGE_KEY = 'wealthrio_dcf_scenario_history_v1';

export function recordDcfHistory(
  label: string,
  inputs: DcfModelInputs,
  weights: { bull: number; base: number; bear: number },
  expectedPrice: number | null
) {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const list: DcfHistoryItem[] = raw ? JSON.parse(raw) : [];
    const newItem: DcfHistoryItem = {
      id: `history-${Date.now()}`,
      timestamp: Date.now(),
      label,
      inputs: { ...inputs },
      weights: { ...weights },
      expectedPrice,
      marketPrice: inputs.marketPrice,
    };
    const next = [newItem, ...list].slice(0, 20); // Keep last 20 runs
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export interface DcfScenarioHistoryPanelProps {
  onLoadHistory: (inputs: DcfModelInputs, weights: { bull: number; base: number; bear: number }) => void;
}

export function DcfScenarioHistoryPanel({ onLoadHistory }: DcfScenarioHistoryPanelProps) {
  const [historyList, setHistoryList] = useState<DcfHistoryItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const loadHistory = () => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHistoryList(parsed);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
    const interval = setInterval(loadHistory, 3000);
    return () => clearInterval(interval);
  }, []);

  const clearHistory = () => {
    setHistoryList([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const deleteItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = historyList.filter(item => item.id !== id);
    setHistoryList(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  if (historyList.length === 0 && !isOpen) {
    return null;
  }

  return (
    <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3 space-y-2.5" data-testid="dcf-scenario-history-panel">
      <div className="flex items-center justify-between cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-md bg-[var(--wt-elevated)] text-[var(--wt-blue)]">
            <History className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
              Riwayat Histori Pengujian Skenario ({historyList.length})
            </div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">
              Bandingkan ulang dan muat kembali snapshot parameter kalkulator DCF sebelumnya.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(!isOpen);
          }}
          className="text-[11px] font-medium text-[var(--wt-blue)] hover:underline"
        >
          {isOpen ? 'Tutup' : 'Lihat Histori'}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-2 pt-2 border-t border-[var(--wt-border)] max-h-64 overflow-y-auto pr-1">
          <div className="flex justify-between items-center text-[11px] text-[var(--wt-muted)] pb-1">
            <span>Daftar Pengujian Tersimpan</span>
            {historyList.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Hapus Semua
              </button>
            )}
          </div>

          {historyList.map((item) => (
            <div
              key={item.id}
              onClick={() => onLoadHistory(item.inputs, item.weights)}
              className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 hover:bg-[var(--wt-elevated)] transition-colors cursor-pointer flex items-center justify-between gap-3 text-[11.5px]"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--wt-text)] truncate">{item.label}</span>
                  <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)] text-[var(--wt-muted)] flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    {new Date(item.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>E[V]: <strong className="text-[var(--wt-blue)]">Rp{Math.round(item.expectedPrice || 0).toLocaleString('id-ID')}</strong></span>
                  <span>Pasar: Rp{item.marketPrice.toLocaleString('id-ID')}</span>
                  <span>Bobot: B{item.weights.bull}% / Ba{item.weights.base}% / Be{item.weights.bear}%</span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  title="Muat kembali"
                  className="px-2 py-1 rounded bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)] hover:bg-[var(--wt-blue-fill)]/25 font-semibold text-[10.5px] flex items-center gap-1"
                >
                  <span>Muat</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => deleteItem(item.id, e)}
                  title="Hapus riwayat ini"
                  className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
