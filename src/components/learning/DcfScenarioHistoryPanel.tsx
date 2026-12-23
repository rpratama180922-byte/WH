import React, { useState, useEffect } from 'react';
import { History, Trash2, ArrowRight, Clock, Target, ListFilter, Sparkles } from 'lucide-react';
import {
  DCF_PRESETS,
  buildDcfScenarios,
  type DcfModelInputs,
} from '../../lib/dcfModelMath.ts';
import { DcfHistoryScatterChart } from './DcfHistoryScatterChart.tsx';
import {
  detectIndustrySector,
  type DcfHistoryItem,
} from '../../lib/dcfHistoryScatterMath.ts';

const HISTORY_STORAGE_KEY = 'wealthrio_dcf_scenario_history_v1';

export function recordDcfHistory(
  label: string,
  inputs: DcfModelInputs,
  weights: { bull: number; base: number; bear: number },
  expectedPrice: number | null,
  sector?: string
) {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const list: DcfHistoryItem[] = raw ? JSON.parse(raw) : [];
    const detectedSector = detectIndustrySector(label, sector);
    const newItem: DcfHistoryItem = {
      id: `history-${Date.now()}`,
      timestamp: Date.now(),
      label,
      sector: detectedSector,
      inputs: { ...inputs },
      weights: { ...weights },
      expectedPrice,
      marketPrice: inputs.marketPrice,
    };
    const next = [newItem, ...list].slice(0, 25); // Keep last 25 runs
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export interface DcfScenarioHistoryPanelProps {
  currentMarketPrice?: number;
  onLoadHistory: (inputs: DcfModelInputs, weights: { bull: number; base: number; bear: number }) => void;
}

export function DcfScenarioHistoryPanel({
  currentMarketPrice = 2850,
  onLoadHistory,
}: DcfScenarioHistoryPanelProps) {
  const [historyList, setHistoryList] = useState<DcfHistoryItem[]>([]);
  const [isOpen, setIsOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'scatter' | 'list'>('scatter');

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

  const seedSampleHistory = () => {
    const seedItems: DcfHistoryItem[] = DCF_PRESETS.map((p, idx) => {
      const scs = buildDcfScenarios(p.inputs);
      const bullPrice = scs.find((s) => s.id === 'bull')?.output.intrinsicPrice ?? 0;
      const basePrice = scs.find((s) => s.id === 'base')?.output.intrinsicPrice ?? 0;
      const bearPrice = scs.find((s) => s.id === 'bear')?.output.intrinsicPrice ?? 0;
      const weights = { bull: 20, base: 60, bear: 20 };
      const expected = bullPrice * 0.2 + basePrice * 0.6 + bearPrice * 0.2;

      return {
        id: `history-seed-${p.id}-${Date.now() - (6 - idx) * 3600_000}`,
        timestamp: Date.now() - (6 - idx) * 3600_000,
        label: `Sektor BEI: ${p.label}`,
        sector: detectIndustrySector(p.label),
        expectedPrice: Math.round(expected),
        marketPrice: p.inputs.marketPrice,
        weights,
        inputs: { ...p.inputs },
      };
    });

    const next = [...seedItems, ...historyList].slice(0, 25);
    setHistoryList(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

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
    const next = historyList.filter((item) => item.id !== id);
    setHistoryList(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3.5 space-y-3"
      data-testid="dcf-scenario-history-panel"
    >
      {/* Header with Title and Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-[var(--wt-border)]">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
          <div className="p-1.5 rounded-lg bg-[var(--wt-elevated)] text-[var(--wt-blue)]">
            <History className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-[var(--wt-text)] flex items-center gap-2">
              <span>Riwayat Pengujian Skenario &amp; Sebaran Titik Nilai Wajar</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-muted)] tabular-nums">
                {historyList.length}
              </span>
            </div>
            <div className="text-[11px] text-[var(--wt-muted)]">
              Amati visualisasi sebaran fair value dalam grafik scatter interaktif dan bandingkan ulang snapshot parameter sebelumnya.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Sub-tab view switcher */}
          <div className="inline-flex rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('scatter');
                setIsOpen(true);
              }}
              data-testid="dcf-history-tab-scatter"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'scatter'
                  ? 'bg-[var(--wt-surface)] text-[var(--wt-blue)] shadow-xs font-semibold'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Grafik Scatter</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('list');
                setIsOpen(true);
              }}
              data-testid="dcf-history-tab-list"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'list'
                  ? 'bg-[var(--wt-surface)] text-[var(--wt-blue)] shadow-xs font-semibold'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>Daftar Riwayat ({historyList.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="text-[11px] font-medium text-[var(--wt-blue)] hover:underline ml-1"
          >
            {isOpen ? 'Sembunyikan' : 'Buka Panel'}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isOpen && (
        <div className="space-y-3">
          {activeTab === 'scatter' ? (
            <DcfHistoryScatterChart
              history={historyList}
              currentMarketPrice={currentMarketPrice}
              onSelectPoint={onLoadHistory}
              onSeedSampleHistory={seedSampleHistory}
            />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              <div className="flex justify-between items-center text-[11px] text-[var(--wt-muted)] pb-1">
                <span>Daftar Pengujian Skenario Tersimpan ({historyList.length})</span>
                <div className="flex items-center gap-2">
                  {historyList.length < 3 && (
                    <button
                      type="button"
                      onClick={seedSampleHistory}
                      className="text-[var(--wt-blue)] hover:underline flex items-center gap-1 text-[10.5px]"
                    >
                      <Sparkles className="w-3 h-3" /> Muat Sampel Sektor BEI
                    </button>
                  )}
                  {historyList.length > 0 && (
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 text-[10.5px]"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus Semua
                    </button>
                  )}
                </div>
              </div>

              {historyList.length === 0 ? (
                <div className="p-6 text-center text-[var(--wt-muted)] text-[11.5px] space-y-2">
                  <p>Belum ada riwayat pengujian skenario tersimpan.</p>
                  <button
                    type="button"
                    onClick={seedSampleHistory}
                    className="px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-blue-fill)] text-[var(--wt-blue)] text-[11px] font-semibold hover:bg-[var(--wt-blue-fill)]/25 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Muat 6 Sektor Industri BEI</span>
                  </button>
                </div>
              ) : (
                historyList.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onLoadHistory(item.inputs, item.weights)}
                    className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 hover:bg-[var(--wt-elevated)] transition-colors cursor-pointer flex items-center justify-between gap-3 text-[11.5px]"
                    data-testid={`dcf-history-item-${item.id}`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--wt-text)] truncate">{item.label}</span>
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-blue)] font-medium">
                          {item.sector || detectIndustrySector(item.label)}
                        </span>
                        <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)] text-[var(--wt-muted)] flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(item.timestamp).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                        <span>
                          E[V]:{' '}
                          <strong className="text-[var(--wt-blue)]">
                            Rp{Math.round(item.expectedPrice || 0).toLocaleString('id-ID')}
                          </strong>
                        </span>
                        <span>Pasar: Rp{item.marketPrice.toLocaleString('id-ID')}</span>
                        <span>
                          Bobot: Bull {item.weights.bull}% / Base {item.weights.base}% / Bear {item.weights.bear}%
                        </span>
                        <span>WACC: {item.inputs.waccPct.toFixed(2)}%</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        title="Muat kembali ke kalkulator"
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
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
