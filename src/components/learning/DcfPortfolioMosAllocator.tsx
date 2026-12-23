import React from 'react';
import { PieChart, ShieldCheck, AlertOctagon, ArrowUpRight, Scale } from 'lucide-react';
import {
  computePortfolioMosAllocation,
  type DcfPortfolioAllocationAdvice,
} from '../../lib/dcfPortfolioAllocationMath.ts';
import type { DcfScenarioDefinition, DcfModelInputs } from '../../lib/dcfModelMath.ts';

export interface DcfPortfolioMosAllocatorProps {
  inputs: DcfModelInputs;
  scenarios: DcfScenarioDefinition[];
  weights: { bull: number; base: number; bear: number };
  expectedPrice: number | null;
}

function fmtRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

export function DcfPortfolioMosAllocator({
  inputs,
  scenarios,
  weights,
  expectedPrice,
}: DcfPortfolioMosAllocatorProps) {
  const bullPrice = scenarios.find((s) => s.id === 'bull')?.output.intrinsicPrice ?? null;
  const bearPrice = scenarios.find((s) => s.id === 'bear')?.output.intrinsicPrice ?? null;

  const advice: DcfPortfolioAllocationAdvice = computePortfolioMosAllocation(
    expectedPrice,
    inputs.marketPrice,
    bullPrice,
    bearPrice,
    weights
  );

  const toneConfig = {
    emerald: {
      badgeBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400',
      pillBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      border: 'border-emerald-500/25',
    },
    blue: {
      badgeBg: 'bg-blue-500/15 border-blue-500/30 text-blue-600 dark:text-blue-400',
      pillBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
      border: 'border-blue-500/25',
    },
    amber: {
      badgeBg: 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400',
      pillBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      border: 'border-amber-500/25',
    },
    rose: {
      badgeBg: 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400',
      pillBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      border: 'border-rose-500/25',
    },
  }[advice.tone];

  return (
    <div
      className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3.5 space-y-3"
      data-testid="dcf-portfolio-mos-allocator"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-[var(--wt-border)]">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]">
            <PieChart className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-[var(--wt-text)]">
              Rekomendasi Alokasi Portofolio Berbasis Margin of Safety (MOS)
            </div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">
              Panduan penyesuaian bobot taktis dan level stop-loss / take-profit berbasis probabilitas valuasi.
            </div>
          </div>
        </div>

        {/* Big Stance Badge */}
        <div className={`px-3 py-1 rounded-lg border text-[11.5px] font-bold ${toneConfig.badgeBg}`} data-testid="dcf-allocation-stance-badge">
          {advice.stance} ({advice.deltaWeightRange})
        </div>
      </div>

      {/* Main Guidance & Sizing Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Rationale & Action */}
        <div className="md:col-span-2 p-3 rounded-lg bg-[var(--wt-elevated)]/30 border border-[var(--wt-border)]/60 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--wt-blue)]" />
            <span className="text-[11.5px] font-semibold text-[var(--wt-text)]">Aksi Taktis Portofolio:</span>
          </div>
          <div className="text-[11.5px] text-[var(--wt-text)] font-medium leading-relaxed">
            {advice.recommendedAction}
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)] leading-relaxed">
            {advice.rationale}
          </div>
        </div>

        {/* Quant Metric Pills */}
        <div className="p-3 rounded-lg bg-[var(--wt-elevated)]/30 border border-[var(--wt-border)]/60 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--wt-text)]">
            <Scale className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
            <span>Kuantifikasi Risiko:</span>
          </div>
          <div className="space-y-1.5 text-[10.5px] tabular-nums">
            <div className="flex justify-between items-center">
              <span className="text-[var(--wt-muted)]">Margin of Safety:</span>
              <span className={`font-bold ${advice.mosPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {advice.mosPct >= 0 ? '+' : ''}{advice.mosPct.toFixed(1)}%
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[var(--wt-muted)]">Probabilitas Untung:</span>
              <span className="font-semibold text-[var(--wt-text)]">{advice.winProbabilityPct}%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[var(--wt-muted)]">Penyesuaian Bobot:</span>
              <span className="font-bold text-[var(--wt-blue)]">{advice.deltaWeightRange}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Execution Targets: Stop Loss vs Take Profit */}
      <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums pt-1">
        <div className="p-2.5 rounded-lg border border-rose-500/20 bg-rose-500/5 space-y-1">
          <div className="flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>Titik Stop-Loss Batas Bawah</span>
          </div>
          <div className="text-[13px] font-bold text-[var(--wt-text)]">
            {fmtRp(advice.stopLossPrice)}
          </div>
          <div className="text-[9.5px] text-[var(--wt-muted)]">
            Proteksi modal jika realitas mendekati skenario Bear Case
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 space-y-1">
          <div className="flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Target Take-Profit Batas Atas</span>
          </div>
          <div className="text-[13px] font-bold text-[var(--wt-text)]">
            {fmtRp(advice.targetTakeProfitPrice)}
          </div>
          <div className="text-[9.5px] text-[var(--wt-muted)]">
            Target realisasi keuntungan saat valuasi menyentuh nilai wajar
          </div>
        </div>
      </div>
    </div>
  );
}
