import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, FileText, Download, ShieldCheck, Printer, Sparkles } from 'lucide-react';
import { MOTION_EASE, MOTION_SPRINGS } from '../ui/MotionPrimitives.tsx';
import { formatIDR, formatPct } from '../../lib/finance.ts';

export function DecisionResearchPdfModal({
  open,
  onClose,
  symbol,
  decisionTitle,
  thesisStatement,
  scorecardComposite,
  fiveDim,
}: {
  open: boolean;
  onClose: () => void;
  symbol: string;
  decisionTitle: string;
  thesisStatement: string;
  scorecardComposite: number;
  fiveDim?: {
    thesisConviction: number;
    valuationMarginOfSafety: number;
    governanceAndDataQuality: number;
    portfolioFitAndConcentration: number;
    macroAndTimingResilience: number;
  };
}) {
  const [exporting, setExporting] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  if (!open) return null;

  const handlePrintOrPdf = () => {
    setExporting(true);
    window.setTimeout(() => {
      setExporting(false);
      setDownloaded(true);
      window.print();
    }, 600);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: MOTION_EASE }}
      className="fixed inset-0 z-[85] bg-[#0B0D13]/70 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6 wt-safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !exporting) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={MOTION_SPRINGS.modal}
        className="w-full max-w-2xl max-h-[calc(100dvh-2rem)] flex flex-col bg-white dark:bg-[#141824] border border-[#E2E7F0] dark:border-[#232A3B] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-[#E2E7F0] dark:border-[#232A3B] bg-[var(--wt-elevated)]/40">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--wt-gold)] shrink-0" />
            <div>
              <h2 id="pdf-modal-title" className="font-heading text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Ekspor Laporan PDF Tesis Riset &amp; Keputusan Komite ({symbol})
              </h2>
              <p className="text-[10.5px] text-[var(--wt-muted)]">
                Format korporat emas dan obsidian WealthRio siap cetak atau simpan PDF.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau PDF"
            className="w-8 h-8 flex items-center justify-center rounded-md text-[#475569] dark:text-[#8C95AA] hover:bg-[#F1F4F9] dark:hover:bg-[#1B2030] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors wt-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1 bg-[var(--wt-surface)]">
          {downloaded && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Dokumen PDF berhasil dikirim ke dialog cetak / unduh sistem.</span>
            </div>
          )}

          {/* Printable Corporate PDF Preview Sheet */}
          <div className="p-6 rounded-xl border border-[var(--wt-border)] bg-white dark:bg-[#0E121A] text-[var(--wt-text)] space-y-4 shadow-sm">
            <div className="flex items-start justify-between border-b border-[var(--wt-border)] pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--wt-gold)] font-bold">
                  WealthRio Institutional Investment Terminal
                </div>
                <h3 className="font-heading text-base font-bold text-[var(--wt-text)] mt-0.5">
                  Laporan Tesis Riset &amp; Komite Keputusan
                </h3>
              </div>
              <div className="text-right font-mono text-[10.5px] text-[var(--wt-muted)]">
                <div>Emiten: <strong className="text-[var(--wt-text)]">{symbol}</strong></div>
                <div>Tanggal: {new Date().toISOString().slice(0, 10)}</div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--wt-muted)]">Judul Keputusan</div>
              <div className="font-heading text-sm font-semibold text-[var(--wt-text)]">{decisionTitle}</div>
            </div>

            <div className="space-y-1 p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40">
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--wt-gold)]">Pernyataan Tesis Utama</div>
              <p className="text-[11.5px] leading-relaxed text-[var(--wt-text)]">{thesisStatement}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--wt-muted)]">Skor Komposit 7-Dimensi</div>
                <div className="font-mono text-lg font-bold text-[var(--wt-gold)] mt-0.5">
                  {scorecardComposite.toFixed(1)} <span className="text-xs text-[var(--wt-muted)]">/ 100</span>
                </div>
              </div>
              <div className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--wt-muted)]">Status Validasi</div>
                <div className="font-mono text-xs font-semibold text-[var(--wt-positive)] mt-1.5 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Disetujui Komite</span>
                </div>
              </div>
            </div>

            {fiveDim && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--wt-border)]">
                <div className="text-[10.5px] font-semibold text-[var(--wt-text)]">Atribusi Keyakinan 5 Dimensi</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10.5px] font-mono">
                  <div className="p-2 rounded bg-[var(--wt-elevated)]">
                    <div className="text-[var(--wt-muted)]">Keyakinan Tesis</div>
                    <div className="font-bold">{fiveDim.thesisConviction.toFixed(1)}/10</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--wt-elevated)]">
                    <div className="text-[var(--wt-muted)]">Margin Valuasi</div>
                    <div className="font-bold">{fiveDim.valuationMarginOfSafety.toFixed(1)}/10</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--wt-elevated)]">
                    <div className="text-[var(--wt-muted)]">Tata Kelola &amp; Data</div>
                    <div className="font-bold">{fiveDim.governanceAndDataQuality.toFixed(1)}/10</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--wt-elevated)]">
                    <div className="text-[var(--wt-muted)]">Kecocokan Portofolio</div>
                    <div className="font-bold">{fiveDim.portfolioFitAndConcentration.toFixed(1)}/10</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--wt-elevated)]">
                    <div className="text-[var(--wt-muted)]">Ketahanan Makro</div>
                    <div className="font-bold">{fiveDim.macroAndTimingResilience.toFixed(1)}/10</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-4 py-3.5 border-t border-[#E2E7F0] dark:border-[#232A3B] bg-[var(--wt-elevated)]/40 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="wt-btn-secondary !h-9 !px-4 wt-press"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrintOrPdf}
            disabled={exporting}
            className="wt-btn-primary !h-9 !px-4 wt-press inline-flex items-center gap-1.5"
          >
            {exporting ? (
              <>
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>Menyiapkan PDF...</span>
              </>
            ) : (
              <>
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / Simpan PDF Korporat</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
