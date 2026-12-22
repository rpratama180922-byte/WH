import React from 'react';
import { Sparkles, RefreshCw, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';

export interface NarrativeDiagnosisData {
  headline: string;
  executiveDiagnosis: string;
  keyDrivers: string[];
  actionableSteps: string[];
  riskCaution: string;
  confidenceTag: 'TINGGI' | 'SEDANG' | 'WASPADA';
}

export interface NarrativeDiagnosisResponse {
  domain: string;
  subjectLabel: string;
  diagnosis: NarrativeDiagnosisData;
  source: 'GEMINI_AI' | 'DETERMINISTIC_FALLBACK';
  model: string;
  generatedAt: string;
}

export const AiNarrativeDiagnosisBox: React.FC<{
  title?: string;
  loading: boolean;
  result: NarrativeDiagnosisResponse | null;
  error?: string | null;
  onRefresh: () => void;
}> = ({ title = 'Diagnosis Naratif Gemini AI', loading, result, error, onRefresh }) => {
  const diag = result?.diagnosis;

  const badgeTone =
    diag?.confidenceTag === 'TINGGI'
      ? 'text-[var(--wt-positive)] border-[var(--wt-positive)]/35 bg-[var(--wt-positive)]/10'
      : diag?.confidenceTag === 'WASPADA'
        ? 'text-[var(--wt-negative)] border-[var(--wt-negative)]/35 bg-[var(--wt-negative)]/10'
        : 'text-[var(--wt-warning)] border-[var(--wt-warning)]/35 bg-[var(--wt-warning)]/10';

  return (
    <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
          </span>
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-1.5">
              <span>{title}</span>
              {result && (
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono bg-[var(--wt-surface)] border border-[var(--wt-border)] text-[var(--wt-muted)]">
                  {result.source === 'GEMINI_AI' ? `Gemini AI (${result.model})` : 'Mesin Analitik Lokal'}
                </span>
              )}
              {diag && (
                <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-semibold border ${badgeTone}`}>
                  Keyakinan: {diag.confidenceTag}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="wt-btn-secondary !h-7 !px-2.5 !text-[11px] flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Menganalisis...' : result ? 'Perbarui Diagnosis AI' : 'Buat Diagnosis AI'}</span>
        </button>
      </div>

      {error && (
        <div className="text-[11px] text-[var(--wt-negative)] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !diag && (
        <div className="text-[11px] text-[var(--wt-muted)] py-2 flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--wt-blue-text)]" />
          <span>Menyusun diagnosis naratif terukur dari metrik portofolio &amp; pasar BEI...</span>
        </div>
      )}

      {diag && (
        <div className="space-y-2.5 text-xs">
          <div className="font-semibold text-[var(--wt-text)]">{diag.headline}</div>
          <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">{diag.executiveDiagnosis}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 space-y-1">
              <div className="text-[10.5px] font-semibold text-[var(--wt-text)] uppercase tracking-wider">
                Pendorong Utama
              </div>
              <ul className="space-y-1">
                {diag.keyDrivers.map((d, i) => (
                  <li key={i} className="text-[11px] text-[var(--wt-muted)] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-[var(--wt-positive)] shrink-0 mt-0.5" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 space-y-1">
              <div className="text-[10.5px] font-semibold text-[var(--wt-text)] uppercase tracking-wider">
                Langkah Tindak Lanjut
              </div>
              <ul className="space-y-1">
                {diag.actionableSteps.map((s, i) => (
                  <li key={i} className="text-[11px] text-[var(--wt-muted)] flex items-start gap-1.5">
                    <ArrowRight className="w-3 h-3 text-[var(--wt-blue-text)] shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="px-2.5 py-2 rounded-lg border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 text-[11px] text-[var(--wt-muted)] flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[var(--wt-text)]">Catatan Risiko:</strong> {diag.riskCaution}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
