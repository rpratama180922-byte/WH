import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Compass, SlidersHorizontal } from 'lucide-react';
import type { InvestmentTheory } from '../../lib/investmentTheoriesTypes.ts';
import {
  resolveTheoryPracticeBridges,
  type PracticeBridgeTarget,
} from '../../lib/theoryPracticeAndCases.ts';

export interface TheoryPracticeBridgeBarProps {
  theory: InvestmentTheory;
  onOpenInlineDcf?: () => void;
}

export function TheoryPracticeBridgeBar({
  theory,
  onOpenInlineDcf,
}: TheoryPracticeBridgeBarProps) {
  const bridges = resolveTheoryPracticeBridges(theory);
  if (bridges.length === 0) return null;

  const renderCardContent = (item: PracticeBridgeTarget) => (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <div className="text-[10.5px] font-mono font-semibold text-[var(--wt-blue)]">
          {item.moduleCode}
        </div>
        <div className="text-[13px] font-semibold text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors leading-snug">
          {item.title}
        </div>
        <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed line-clamp-2">
          {item.subtitle}
        </p>
      </div>
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 text-[11px] font-medium text-[var(--wt-text)] group-hover:border-[var(--wt-blue)] group-hover:text-[var(--wt-blue)] transition-colors whitespace-nowrap shrink-0 mt-0.5">
        {item.ctaLabel}
        <ArrowUpRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </div>
  );

  return (
    <section
      className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3"
      data-testid="theory-practice-bridge"
      aria-label="Jembatan praktik langsung ke modul terminal"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
          <div>
            <h2 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
              Jembatan Praktik Langsung ke Modul Terminal
            </h2>
            <p className="text-[11.5px] text-[var(--wt-muted)]">
              Uji langsung konsep <strong className="font-medium text-[var(--wt-text)]">{theory.domainLabel}</strong> ini pada data BEI dan portofolio aktif Anda.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {bridges.map((item) => {
          if (item.actionKind === 'dcf_lab' && onOpenInlineDcf) {
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`bridge-btn-${item.id}`}
                onClick={onOpenInlineDcf}
                className="wt-library-card group text-left rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/70 p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[10.5px] font-mono font-semibold text-[var(--wt-blue)] flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3" />
                      {item.moduleCode}
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors leading-snug">
                      {item.title}
                    </div>
                    <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed line-clamp-2">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 text-[11px] font-medium text-[var(--wt-text)] group-hover:border-[var(--wt-blue)] group-hover:text-[var(--wt-blue)] transition-colors whitespace-nowrap shrink-0 mt-0.5">
                    {item.ctaLabel}
                  </span>
                </div>
              </button>
            );
          }

          return (
            <Link
              key={item.id}
              to={item.to}
              data-testid={`bridge-btn-${item.id}`}
              className="wt-library-card group block rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/70 p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]"
            >
              {renderCardContent(item)}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
