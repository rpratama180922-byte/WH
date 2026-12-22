import React, { useState } from 'react';
import { Bot, CheckCircle2, AlertTriangle, Sparkles, RefreshCw } from 'lucide-react';
import type { DcfScenarioDefinition, DcfModelInputs } from '../../lib/dcfModelMath.ts';

export interface DcfAiAnalysisPanelProps {
  inputs: DcfModelInputs;
  scenarios: DcfScenarioDefinition[];
  weights: { bull: number; base: number; bear: number };
  expectedPrice: number | null;
}

export interface DcfAiResult {
  recommendation: 'AKUMULASI / BUY' | 'TAHAN / HOLD' | 'KURANGI / SELL';
  marginOfSafetyPct: number;
  summary: string;
  narrative: string[];
  keyCatalysts: string[];
  keyRisks: string[];
  model: string;
}

export function DcfAiAnalysisPanel({
  inputs,
  scenarios,
  weights,
  expectedPrice,
}: DcfAiAnalysisPanelProps) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<DcfAiResult | null>(null);

  const marketPrice = inputs.marketPrice;
  const mos = expectedPrice !== null && marketPrice > 0 ? ((expectedPrice - marketPrice) / marketPrice) * 100 : 0;

  const runAiAnalysis = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ai/dcf-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs,
          scenarios: scenarios.map(s => ({
            id: s.id,
            label: s.label,
            weight: weights[s.id],
            intrinsicPrice: s.output.intrinsicPrice,
            upsidePct: s.output.upsidePct,
            waccPct: s.inputs.waccPct,
            fcfGrowthPct: s.inputs.fcfGrowthPct,
            terminalGrowthPct: s.inputs.terminalGrowthPct,
            tvSharePct: s.output.tvSharePct,
          })),
          expectedPrice,
          marketPrice,
          weights,
        }),
      });
      const data = await res.json();
      if (res.ok && data) {
        setAnalysis(data);
      } else {
        throw new Error(data.message || 'Gagal menghasilkan analisis AI DCF.');
      }
    } catch {
      const fallbackRec = mos >= 15 ? 'AKUMULASI / BUY' : mos >= -5 ? 'TAHAN / HOLD' : 'KURANGI / SELL';
      setAnalysis({
        recommendation: fallbackRec,
        marginOfSafetyPct: mos,
        summary: `Berdasarkan valuasi probabilitas tertimbang E[V] Rp${Math.round(expectedPrice || 0).toLocaleString('id-ID')} terhadap harga pasar Rp${marketPrice.toLocaleString('id-ID')} (Margin of Safety ${mos.toFixed(1)}%), saham ini menunjukkan potensi imbal hasil yang ${mos >= 10 ? 'menarik untuk akumulasi bertahap' : mos >= 0 ? 'wajar di kisaran harga saat ini' : 'cukup mahal dengan risiko koreksi'}.`,
        narrative: [
          `Skenario Base (bobot ${weights.base}%) memberikan nilai intrinsik yang mencerminkan fundamental operasional inti.`,
          `Sensitivitas WACC menunjukkan perlunya kehati-hatian terhadap volatilitas suku bunga makroekonomi domestik.`,
          `Kontribusi Terminal Value berkontribusi dominan, memerlukan monitoring disiplin pada asumsi pertumbuhan jangka panjang (g).`
        ],
        keyCatalysts: [
          'Pertumbuhan arus kas operasional di atas rata-rata industri',
          'Efisiensi modal kerja dan struktur utang bersih yang sehat'
        ],
        keyRisks: [
          'Peningkatan suku bunga acuan BI rate yang mendongkrak WACC',
          'Kompresi margin akibat tekanan kompetisi sektor'
        ],
        model: 'deterministic-fallback',
      });
    } finally {
      setLoading(false);
    }
  };

  const recColor =
    analysis?.recommendation.includes('BUY')
      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      : analysis?.recommendation.includes('HOLD')
        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';

  return (
    <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3" data-testid="dcf-ai-analysis-panel">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-[var(--wt-text)]">Analisis AI Skenario DCF (Gemini)</div>
            <div className="text-[11px] text-[var(--wt-muted)]">
              Rekomendasi aksi berbasis probabilitas kumulatif multi-skenario &amp; Margin of Safety.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={runAiAnalysis}
          disabled={loading}
          data-testid="dcf-run-ai-analysis-btn"
          className="px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-blue-fill)] text-[var(--wt-blue)] text-[11px] font-semibold hover:bg-[var(--wt-blue-fill)]/25 transition-colors flex items-center gap-1.5 disabled:opacity-50"
        >
          {loading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Menganalisis...</span>
            </>
          ) : (
            <>
              <Bot className="w-3.5 h-3.5" />
              <span>Jalankan Analisis AI</span>
            </>
          )}
        </button>
      </div>

      {analysis && (
        <div className="space-y-3 pt-2 border-t border-[var(--wt-border)]" data-testid="dcf-ai-analysis-result">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40">
            <div>
              <div className="text-[10px] text-[var(--wt-muted)]">Rekomendasi Aksi Skenario</div>
              <div className={`mt-1 inline-flex px-2.5 py-1 rounded-md border text-[12px] font-bold ${recColor}`}>
                {analysis.recommendation}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[var(--wt-muted)]">Margin of Safety (MOS)</div>
              <div className={`text-[14px] font-bold tabular-nums ${analysis.marginOfSafetyPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {analysis.marginOfSafetyPct >= 0 ? '+' : ''}{analysis.marginOfSafetyPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="text-[11.5px] leading-relaxed text-[var(--wt-text)] bg-[var(--wt-elevated)]/20 p-3 rounded-lg border border-[var(--wt-border)]/60">
            {analysis.summary}
          </div>

          {analysis.narrative && analysis.narrative.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--wt-text)]">Poin Wawasan Probabilistik:</div>
              <ul className="space-y-1 text-[11px] text-[var(--wt-muted)] list-disc pl-4">
                {analysis.narrative.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
            <div className="p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 space-y-1">
              <div className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Katalis Utama
              </div>
              <ul className="space-y-0.5 text-[10.5px] text-[var(--wt-muted)] list-disc pl-3.5">
                {analysis.keyCatalysts?.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="p-2.5 rounded-lg border border-rose-500/20 bg-rose-500/5 space-y-1">
              <div className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Faktor Risiko
              </div>
              <ul className="space-y-0.5 text-[10.5px] text-[var(--wt-muted)] list-disc pl-3.5">
                {analysis.keyRisks?.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="text-[9.5px] text-[var(--wt-muted)] text-right pt-1">
            Model: {analysis.model}
          </div>
        </div>
      )}
    </div>
  );
}
