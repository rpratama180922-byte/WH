import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle, Sparkles, X, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { METRIC_METHODOLOGY_CATALOG } from '../../lib/wealthIntelligence.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';

interface AiMetricExplanation {
  plainSummary: string;
  interpretationOfValue: string;
  analogy: string;
  actionableChecklist: string[];
  watchOut: string;
}

export function MethodologyPopover({
  metricId,
  label,
  currentValue,
  symbol,
  companyName,
  sectorName,
  contextNote,
  fallbackTitle,
  fallbackSummary,
  align = 'right',
}: {
  metricId: string;
  label?: string;
  currentValue?: string;
  symbol?: string;
  companyName?: string;
  sectorName?: string;
  contextNote?: string;
  fallbackTitle?: string;
  fallbackSummary?: string;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiData, setAiData] = useState<AiMetricExplanation | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { apiFetch } = useTerminal();

  const doc = METRIC_METHODOLOGY_CATALOG.find((m) => m.id === metricId);
  const displayTitle = doc?.term ?? fallbackTitle ?? label ?? metricId;
  const displaySummary = doc?.plainSummary ?? fallbackSummary ?? 'Penjelasan metodologi metrik kuantitatif.';

  useEffect(() => {
    setAiData(null);
    setAiError(null);
  }, [metricId, currentValue, symbol]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!doc && !fallbackTitle && !fallbackSummary) return null;

  const handleExplainWithAi = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch<{
        explanation: AiMetricExplanation;
      }>('/api/v1/intelligence/explain-metric', {
        method: 'POST',
        body: JSON.stringify({
          metricId,
          metricLabel: displayTitle,
          currentValue,
          symbol,
          companyName,
          sectorName,
          contextNote:
            contextNote ??
            (doc ? `Ringkasan baku: ${doc.plainSummary}. Panduan: ${doc.interpretationGuide}` : undefined),
        }),
      });
      setAiData(res.explanation);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil penjelasan AI dari server.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative inline-flex items-center shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={`Penjelasan mudah ${displayTitle}`}
        title={`Pahami ${displayTitle}`}
        className="inline-flex items-center gap-1 text-[10.5px] text-[var(--wt-muted)] hover:text-[var(--wt-blue)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]/40 rounded px-0.5 py-0.5"
      >
        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
        {label && <span className="truncate">{label}</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Panduan ${displayTitle}`}
          onClick={(e) => e.stopPropagation()}
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} top-full mt-1.5 z-50 w-80 sm:w-[390px] max-h-[78vh] overflow-y-auto rounded-lg wt-glass-strong border border-[var(--wt-border-strong)] shadow-2xl p-3 text-[11.5px] text-left space-y-2`}
        >
          <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-[var(--wt-border)]">
            <div className="min-w-0">
              <div className="font-heading font-semibold text-xs text-[var(--wt-text)] leading-snug">
                {displayTitle}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                {doc?.englishTerm && (
                  <span className="text-[10px] font-mono text-[var(--wt-muted)]">
                    {doc.englishTerm}
                  </span>
                )}
                {symbol && currentValue && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--wt-blue)]/12 text-[var(--wt-blue)] font-mono text-[10px] font-semibold">
                    {symbol}: {currentValue}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup penjelasan"
              className="p-0.5 text-[var(--wt-muted)] hover:text-[var(--wt-text)] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[var(--wt-text)] leading-relaxed">{displaySummary}</p>

          {doc?.analogy && (
            <div className="rounded-md bg-[var(--wt-elevated)]/70 border border-[var(--wt-border)] px-2.5 py-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wt-blue)] mb-0.5">
                Analogi Sederhana
              </div>
              <p className="text-[11px] text-[var(--wt-text)] leading-snug">{doc.analogy}</p>
            </div>
          )}

          {(doc?.goodBenchmark || doc?.redFlag) && (
            <div className="grid grid-cols-1 gap-1.5 text-[11px]">
              {doc.goodBenchmark && (
                <div className="flex items-start gap-1.5 rounded border border-[var(--wt-positive)]/25 bg-[var(--wt-positive)]/5 px-2 py-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[var(--wt-positive)]">Patokan Sehat: </span>
                    <span className="text-[var(--wt-text)]">{doc.goodBenchmark}</span>
                  </div>
                </div>
              )}
              {doc.redFlag && (
                <div className="flex items-start gap-1.5 rounded border border-[var(--wt-negative)]/25 bg-[var(--wt-negative)]/5 px-2 py-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-negative)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[var(--wt-negative)]">Sinyal Waspada: </span>
                    <span className="text-[var(--wt-text)]">{doc.redFlag}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {doc && (
            <details className="rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]/50 px-2.5 py-1.5">
              <summary className="cursor-pointer text-[10.5px] font-semibold text-[var(--wt-muted)] hover:text-[var(--wt-text)] select-none">
                Rumus, Input &amp; Keterbatasan Teknis
              </summary>
              <div className="mt-1.5 space-y-1.5 text-[10.5px] text-[var(--wt-muted)]">
                <div className="px-2 py-1 rounded bg-[var(--wt-elevated)] font-mono text-[10.5px] text-[var(--wt-blue)] break-words">
                  {doc.formula}
                </div>
                <div>
                  <strong className="text-[var(--wt-text)]">Input:</strong> {doc.inputs}
                </div>
                <div>
                  <strong className="text-[var(--wt-text)]">Panduan:</strong> {doc.interpretationGuide}
                </div>
                <div>
                  <strong className="text-[var(--wt-text)]">Keterbatasan:</strong> {doc.limitations}
                </div>
              </div>
            </details>
          )}

          <div className="pt-1 border-t border-[var(--wt-border)] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
                Tafsir Kontekstual AI
              </span>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleExplainWithAi()}
                className="wt-btn-secondary !h-6 !px-2 text-[10.5px] inline-flex items-center gap-1"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Menafsirkan...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 text-[var(--wt-blue)]" />
                    <span>{aiData ? 'Perbarui Tafsir AI' : 'Tafsirkan Angka Ini'}</span>
                  </>
                )}
              </button>
            </div>

            {aiError && (
              <div className="rounded border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 px-2 py-1.5 text-[10.5px] text-[var(--wt-negative)]">
                {aiError}
              </div>
            )}

            {aiData && (
              <div className="rounded-md border border-[var(--wt-blue)]/25 bg-[var(--wt-blue)]/5 p-2 space-y-1.5 text-[11px]">
                <p className="font-medium text-[var(--wt-text)] leading-snug">
                  {aiData.interpretationOfValue}
                </p>
                <p className="text-[10.5px] text-[var(--wt-muted)] leading-snug">
                  <strong className="text-[var(--wt-text)]">Analogi:</strong> {aiData.analogy}
                </p>
                {aiData.actionableChecklist.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[10.5px] text-[var(--wt-text)]">
                    {aiData.actionableChecklist.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
                <div className="text-[10.5px] text-[var(--wt-warning)] leading-snug">
                  <strong>Waspada:</strong> {aiData.watchOut}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
