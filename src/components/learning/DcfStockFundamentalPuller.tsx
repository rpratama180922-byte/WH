import React, { useState } from 'react';
import { Search, Building2, CheckCircle2, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import {
  fetchStockFundamentalDcfProfile,
  profileToDcfInputs,
  type StockFundamentalDcfProfile,
} from '../../lib/dcfStockFundamentals.ts';
import type { DcfModelInputs } from '../../lib/dcfModelMath.ts';

export interface DcfStockFundamentalPullerProps {
  onApplyStockProfile: (inputs: DcfModelInputs, profile: StockFundamentalDcfProfile) => void;
}

export function DcfStockFundamentalPuller({ onApplyStockProfile }: DcfStockFundamentalPullerProps) {
  const [tickerInput, setTickerInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<StockFundamentalDcfProfile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFetchStock = async (symbolToFetch: string) => {
    const sym = symbolToFetch.trim().toUpperCase().replace(/\.JK$/i, '');
    if (!sym) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const profile = await fetchStockFundamentalDcfProfile(sym);
      if (profile) {
        setSelectedProfile(profile);
      } else {
        setErrorMsg(`Emiten ${sym} tidak ditemukan di katalog fundamental BEI. Silakan coba kode seperti BBCA, TLKM, ASII, BMRI, atau ICBP.`);
      }
    } catch {
      setErrorMsg(`Gagal memuat data fundamental untuk ${sym}.`);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!selectedProfile) return;
    const inputs = profileToDcfInputs(selectedProfile);
    onApplyStockProfile(inputs, selectedProfile);
  };

  return (
    <div
      className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3.5 space-y-3"
      data-testid="dcf-stock-puller"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-[var(--wt-border)]">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-[var(--wt-text)]">
              Tarik Otomatis Fundamental Emiten BEI
            </div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">
              Isi parameter DCF secara instan berdasarkan data keuangan riil laporan tahunan &amp; harga pasar bursa.
            </div>
          </div>
        </div>

        {/* Quick Ticker Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'ICBP', 'ADRO'].map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => {
                setTickerInput(sym);
                handleFetchStock(sym);
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                selectedProfile?.symbol === sym
                  ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                  : 'border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--wt-muted)]" />
          <input
            type="text"
            value={tickerInput}
            onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleFetchStock(tickerInput);
            }}
            placeholder="Masukkan kode saham BEI (misal: BBCA, ASII, BMRI, TLKM)..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[11.5px] font-semibold text-[var(--wt-text)] placeholder:font-normal placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue)] uppercase"
            data-testid="dcf-stock-ticker-input"
          />
        </div>

        <button
          type="button"
          disabled={loading || !tickerInput.trim()}
          onClick={() => handleFetchStock(tickerInput)}
          className="px-3.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-blue-fill)] text-[var(--wt-blue)] text-[11px] font-semibold hover:bg-[var(--wt-blue-fill)]/25 flex items-center gap-1.5 transition-colors disabled:opacity-50"
          data-testid="dcf-fetch-stock-btn"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Memuat...</span>
            </>
          ) : (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tarik Fundamental</span>
            </>
          )}
        </button>
      </div>

      {/* Error message */}
      {errorMsg && (
        <div className="p-2.5 rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[11px]">
          {errorMsg}
        </div>
      )}

      {/* Selected Stock Profile Preview Card */}
      {selectedProfile && (
        <div
          className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 space-y-2.5 text-[11px]"
          data-testid="dcf-loaded-stock-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--wt-border)]/60">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-[var(--wt-blue)]">{selectedProfile.symbol}</span>
                <span className="text-[12px] font-medium text-[var(--wt-text)]">{selectedProfile.name}</span>
                <span className="px-1.5 py-0.2 rounded text-[9.5px] font-semibold bg-[var(--wt-surface)] border border-[var(--wt-border)] text-[var(--wt-muted)]">
                  {selectedProfile.sector}
                </span>
              </div>
              <div className="text-[10px] text-[var(--wt-muted)] pt-0.5">{selectedProfile.description}</div>
            </div>

            <button
              type="button"
              onClick={handleApply}
              data-testid="dcf-apply-stock-btn"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Terapkan ke Kalkulator DCF</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Key Parameters Extracted */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 tabular-nums text-center">
            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Harga Pasar</div>
              <div className="font-bold text-[var(--wt-text)]">Rp{selectedProfile.marketPrice.toLocaleString('id-ID')}</div>
            </div>

            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Arus Kas Bebas (FCF)</div>
              <div className="font-bold text-[var(--wt-blue)]">Rp{selectedProfile.baseFcfB.toLocaleString('id-ID')} M</div>
            </div>

            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Saham Beredar</div>
              <div className="font-bold text-[var(--wt-text)]">{selectedProfile.sharesB.toFixed(2)} M lembar</div>
            </div>

            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Utang Bersih</div>
              <div className="font-bold text-[var(--wt-text)]">
                {selectedProfile.netDebtB < 0 ? `Kas Rp${Math.abs(selectedProfile.netDebtB).toLocaleString('id-ID')} M` : `Rp${selectedProfile.netDebtB.toLocaleString('id-ID')} M`}
              </div>
            </div>

            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Pertumbuhan FCF (g)</div>
              <div className="font-bold text-emerald-600 dark:text-emerald-400">+{selectedProfile.fcfGrowthPct.toFixed(1)}%</div>
            </div>

            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Biaya Modal (WACC)</div>
              <div className="font-bold text-amber-600 dark:text-amber-400">{selectedProfile.waccPct.toFixed(2)}%</div>
            </div>

            <div className="p-1.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)]/50">
              <div className="text-[9px] text-[var(--wt-muted)]">Terminal g</div>
              <div className="font-bold text-[var(--wt-text)]">{selectedProfile.terminalGrowthPct.toFixed(2)}%</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
