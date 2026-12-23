import React, { useEffect, useState } from 'react';
import { FileText, Download, X, Printer, ShieldCheck } from 'lucide-react';
import { exportDcfResearchReportPdf, type DcfResearchReportPayload } from '../../lib/dcfEquityResearchPdfExport.ts';
import { computePortfolioMosAllocation } from '../../lib/dcfPortfolioAllocationMath.ts';
import type { DcfModelInputs, DcfModelOutput, DcfScenarioDefinition } from '../../lib/dcfModelMath.ts';

export interface DcfResearchReportModalProps {
  inputs: DcfModelInputs;
  output: DcfModelOutput;
  scenarios: DcfScenarioDefinition[];
  weights: { bull: number; base: number; bear: number };
  expectedPrice: number | null;
  activeStockTicker?: string;
  activeStockName?: string;
  activeSector?: string;
}

function fmtRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

export function DcfResearchReportModal({
  inputs,
  output,
  scenarios,
  weights,
  expectedPrice,
  activeStockTicker = 'IDX',
  activeStockName = 'Analisis Model DCF Terdistribusi',
  activeSector = 'Pasar Modal Indonesia',
}: DcfResearchReportModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [tickerInput, setTickerInput] = useState(activeStockTicker);
  const [companyNameInput, setCompanyNameInput] = useState(activeStockName);

  useEffect(() => {
    setTickerInput(activeStockTicker);
    setCompanyNameInput(activeStockName);
  }, [activeStockTicker, activeStockName]);

  const bullPrice = scenarios.find((s) => s.id === 'bull')?.output.intrinsicPrice ?? null;
  const bearPrice = scenarios.find((s) => s.id === 'bear')?.output.intrinsicPrice ?? null;

  const advice = computePortfolioMosAllocation(
    expectedPrice,
    inputs.marketPrice,
    bullPrice,
    bearPrice,
    weights
  );

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const payload: DcfResearchReportPayload = {
        ticker: tickerInput || activeStockTicker,
        companyName: companyNameInput || activeStockName,
        sector: activeSector,
        inputs,
        output,
        scenarios,
        weights,
        expectedPrice,
        advice,
      };
      await exportDcfResearchReportPdf(payload);
    } catch (err) {
      console.error('Failed to export DCF PDF report:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        data-testid="dcf-open-pdf-report-btn"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)] text-[11px] font-semibold text-[var(--wt-text)] transition-colors shadow-xs"
        title="Buka pratinjau & unduh laporan riset ekuitas DCF institusional 1 halaman (PDF)"
      >
        <FileText className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
        <span>Laporan Riset PDF 1 Halaman</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs" data-testid="dcf-pdf-report-modal">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-[var(--wt-border)] flex items-center justify-between gap-3 bg-[var(--wt-elevated)]/30">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[14px] font-bold text-[var(--wt-text)]">
                    Pratinjau Laporan Riset Ekuitas DCF (1 Halaman)
                  </div>
                  <div className="text-[11px] text-[var(--wt-muted)]">
                    Dokumen ringkasan riset siap cetak/unduh berstandar analis institusi pasar modal.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body / Report Preview */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-[11px]">
              {/* Metadata Inputs */}
              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[var(--wt-elevated)]/20 border border-[var(--wt-border)]/50">
                <div>
                  <label className="text-[9.5px] text-[var(--wt-muted)] font-semibold uppercase">Kode Saham (Ticker):</label>
                  <input
                    type="text"
                    value={tickerInput}
                    onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
                    className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-bold text-[var(--wt-text)] uppercase"
                  />
                </div>
                <div>
                  <label className="text-[9.5px] text-[var(--wt-muted)] font-semibold uppercase">Nama Emiten / Laporan:</label>
                  <input
                    type="text"
                    value={companyNameInput}
                    onChange={(e) => setCompanyNameInput(e.target.value)}
                    className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-medium text-[var(--wt-text)]"
                  />
                </div>
              </div>

              {/* Report Header Card */}
              <div className="p-3.5 rounded-lg bg-slate-900 text-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-bold">WEALTHRIO EQUITY RESEARCH MEMO</div>
                    <div className="text-[10px] text-slate-400">
                      {tickerInput} · {companyNameInput} · Sektor: {activeSector}
                    </div>
                  </div>
                  <div className="px-2.5 py-1 rounded bg-sky-600 text-white font-bold text-[10.5px]">
                    {advice.stance}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-1 text-center tabular-nums text-[10px]">
                  <div className="p-1.5 rounded bg-slate-800 border border-slate-700">
                    <div className="text-slate-400 text-[9px]">Harga Pasar</div>
                    <div className="font-bold text-white">Rp{inputs.marketPrice.toLocaleString('id-ID')}</div>
                  </div>
                  <div className="p-1.5 rounded bg-slate-800 border border-slate-700">
                    <div className="text-slate-400 text-[9px]">Nilai Wajar E[V]</div>
                    <div className="font-bold text-sky-400">Rp{Math.round(expectedPrice || 0).toLocaleString('id-ID')}</div>
                  </div>
                  <div className="p-1.5 rounded bg-slate-800 border border-slate-700">
                    <div className="text-slate-400 text-[9px]">Margin of Safety</div>
                    <div className={`font-bold ${advice.mosPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {advice.mosPct >= 0 ? '+' : ''}{advice.mosPct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-slate-800 border border-slate-700">
                    <div className="text-slate-400 text-[9px]">Penyesuaian Bobot</div>
                    <div className="font-bold text-sky-300">{advice.deltaWeightRange}</div>
                  </div>
                </div>
              </div>

              {/* Summary Strategy */}
              <div className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/25 space-y-1">
                <div className="font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                  <span>Tesis Eksekutif &amp; Strategi Alokasi Portofolio</span>
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] leading-relaxed">
                  {advice.recommendedAction} {advice.rationale} Titik stop-loss ditetapkan pada {fmtRp(advice.stopLossPrice)}, dan target profit terdekat pada {fmtRp(advice.targetTakeProfitPrice)}.
                </div>
              </div>

              {/* Scenario Valuation Summary Table */}
              <div className="space-y-1">
                <div className="font-semibold text-[var(--wt-text)]">Rincian Multi-Skenario Valuasi (DCF):</div>
                <table className="w-full text-left text-[10.5px] tabular-nums border border-[var(--wt-border)] rounded-md overflow-hidden">
                  <thead className="bg-[var(--wt-elevated)]/50 text-[var(--wt-muted)]">
                    <tr>
                      <th className="p-1.5">Skenario</th>
                      <th className="p-1.5">Bobot</th>
                      <th className="p-1.5">WACC</th>
                      <th className="p-1.5">FCF Growth</th>
                      <th className="p-1.5">Nilai Wajar</th>
                      <th className="p-1.5">Upside / MOS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--wt-border)]/50">
                    {scenarios.map((sc) => (
                      <tr key={sc.id} className="hover:bg-[var(--wt-elevated)]/20">
                        <td className="p-1.5 font-medium text-[var(--wt-text)]">{sc.label}</td>
                        <td className="p-1.5">{weights[sc.id]}%</td>
                        <td className="p-1.5">{sc.inputs.waccPct.toFixed(2)}%</td>
                        <td className="p-1.5">{sc.inputs.fcfGrowthPct.toFixed(1)}%</td>
                        <td className="p-1.5 font-bold text-[var(--wt-blue)]">
                          {sc.output.intrinsicPrice ? fmtRp(sc.output.intrinsicPrice) : '—'}
                        </td>
                        <td className={`p-1.5 font-semibold ${sc.output.upsidePct !== null && sc.output.upsidePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {sc.output.upsidePct !== null ? `${sc.output.upsidePct >= 0 ? '+' : ''}${sc.output.upsidePct.toFixed(1)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[var(--wt-blue-fill)]/10 font-bold">
                      <td className="p-1.5 text-[var(--wt-blue)]">Ekspektasi Tertimbang E[V]</td>
                      <td className="p-1.5">100%</td>
                      <td className="p-1.5">{inputs.waccPct.toFixed(2)}%</td>
                      <td className="p-1.5">{inputs.fcfGrowthPct.toFixed(1)}%</td>
                      <td className="p-1.5 text-[var(--wt-blue)]">{fmtRp(expectedPrice || 0)}</td>
                      <td className={`p-1.5 ${advice.mosPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {advice.mosPct >= 0 ? '+' : ''}{advice.mosPct.toFixed(1)}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer / Action Buttons */}
            <div className="p-3.5 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 bg-[var(--wt-elevated)]/20">
              <span className="text-[10px] text-[var(--wt-muted)]">
                Format: Dokumen PDF Standar A4 (1 Halaman Siap Cetak / Bagikan)
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                >
                  Tutup
                </button>

                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={isExporting}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-[var(--wt-blue)] border border-[var(--wt-border)] hover:bg-[var(--wt-blue-fill)]/25 text-[11px] font-bold flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50"
                  data-testid="dcf-download-pdf-btn"
                >
                  {isExporting ? (
                    <>
                      <Printer className="w-3.5 h-3.5 animate-spin" />
                      <span>Membuat PDF...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Laporan PDF</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
