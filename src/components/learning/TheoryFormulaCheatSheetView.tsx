import React, { useMemo, useState } from 'react';
import { BookOpen, Calculator, RotateCcw } from 'lucide-react';
import {
  FORMULA_CATEGORIES,
  FORMULA_CHEATSHEET,
  type FormulaCategory,
  type FormulaCheatItem,
} from '../../lib/theoryPracticeAndCases.ts';

export interface TheoryFormulaCheatSheetViewProps {
  searchQuery?: string;
  onOpenTheory: (theoryId: string) => void;
}

const TONE_CLASS: Record<'positive' | 'neutral' | 'negative', string> = {
  positive: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  neutral: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  negative: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

function buildDefaults(item: FormulaCheatItem): Record<string, number> {
  const rec: Record<string, number> = {};
  for (const inp of item.inputs) {
    rec[inp.key] = inp.defaultValue;
  }
  return rec;
}

export function TheoryFormulaCheatSheetView({
  searchQuery = '',
  onOpenTheory,
}: TheoryFormulaCheatSheetViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<FormulaCategory | 'ALL'>('ALL');
  const [inputState, setInputState] = useState<Record<string, Record<string, number>>>(() => {
    const initial: Record<string, Record<string, number>> = {};
    for (const item of FORMULA_CHEATSHEET) {
      initial[item.id] = buildDefaults(item);
    }
    return initial;
  });

  const filteredFormulas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FORMULA_CHEATSHEET.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${item.code} ${item.name} ${item.category} ${item.formulaExpr} ${item.benchmarkNote} ${item.variables.map((v) => `${v.symbol} ${v.name} ${v.meaning}`).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [selectedCategory, searchQuery]);

  const updateInput = (formulaId: string, key: string, rawValue: string) => {
    const num = Number(rawValue);
    setInputState((prev) => ({
      ...prev,
      [formulaId]: {
        ...prev[formulaId],
        [key]: Number.isFinite(num) ? num : 0,
      },
    }));
  };

  const resetFormula = (item: FormulaCheatItem) => {
    setInputState((prev) => ({
      ...prev,
      [item.id]: buildDefaults(item),
    }));
  };

  return (
    <section
      className="space-y-4"
      data-testid="theory-formulas-view"
      aria-label="Glosarium dan kalkulator rumus cepat"
    >
      {/* Header & Category Filter */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[var(--wt-blue)]" />
            <h2 className="text-[16px] font-semibold text-[var(--wt-text)]">
              Glosarium &amp; Kalkulator Rumus Cepat
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--wt-muted)]">
            Rumus kunci valuasi, portofolio, kredit, dan statistik kuantitatif beserta arti variabel, satuan, dan kalkulator mini sekali pakai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
              selectedCategory === 'ALL'
                ? 'bg-[var(--wt-blue-fill)] text-white'
                : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
            }`}
          >
            Semua ({FORMULA_CHEATSHEET.length})
          </button>
          {FORMULA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredFormulas.length === 0 ? (
        <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-8 text-center text-[13px] text-[var(--wt-muted)]">
          Tidak ada rumus yang cocok dengan kata kunci pencarian Anda.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredFormulas.map((item) => {
            const vals = inputState[item.id] ?? buildDefaults(item);
            const result = item.evaluate(vals);
            return (
              <article
                key={item.id}
                data-testid={`formula-card-${item.id}`}
                style={{ '--card-accent': '#1d4ed8' } as React.CSSProperties}
                className="wt-library-card rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] flex flex-col"
              >
                <div className="wt-library-spine w-full bg-[var(--wt-blue-fill)]" />
                <div className="p-5 flex-1 flex flex-col gap-4">
                  {/* Card Top */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-mono text-[var(--wt-muted)] tabular-nums">
                        <span className="font-semibold text-[var(--wt-blue)]">{item.code}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{item.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Satuan: {item.unit}</span>
                      </div>
                      <h3 className="text-[15.5px] font-semibold text-[var(--wt-text)]">
                        {item.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      data-testid={`formula-open-theory-${item.id}`}
                      onClick={() => onOpenTheory(item.relatedTheoryId)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                      Baca Teori
                    </button>
                  </div>

                  {/* Formula Expression */}
                  <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/80 px-3.5 py-2.5 font-mono text-[12.5px] font-semibold text-[var(--wt-text)] overflow-x-auto">
                    {item.formulaExpr}
                  </div>

                  {/* Variables Glossary */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
                      Keterangan Variabel
                    </div>
                    <dl className="divide-y divide-[var(--wt-border)]/70 rounded-lg border border-[var(--wt-border)]/70 bg-[var(--wt-elevated)]/20">
                      {item.variables.map((v) => (
                        <div
                          key={v.symbol}
                          className="px-3 py-1.5 grid grid-cols-12 gap-2 text-[11.5px] items-baseline"
                        >
                          <dt className="col-span-3 sm:col-span-2 font-mono font-semibold text-[var(--wt-text)] truncate">
                            {v.symbol}
                          </dt>
                          <dd className="col-span-9 sm:col-span-10 text-[var(--wt-muted)] leading-snug">
                            <span className="font-medium text-[var(--wt-text)]">{v.name}</span> ({v.unit}) — {v.meaning}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {/* Mini One-Shot Calculator */}
                  <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
                        <Calculator className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                        Kalkulator Mini Cepat
                      </span>
                      <button
                        type="button"
                        onClick={() => resetFormula(item)}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--wt-muted)] hover:text-[var(--wt-text)] transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {item.inputs.map((inp) => (
                        <label key={inp.key} className="block space-y-1">
                          <span className="block text-[10.5px] text-[var(--wt-muted)] truncate">
                            {inp.label} ({inp.unit})
                          </span>
                          <input
                            type="number"
                            data-testid={`formula-input-${item.id}-${inp.key}`}
                            min={inp.min}
                            max={inp.max}
                            step={inp.step}
                            value={vals[inp.key] ?? inp.defaultValue}
                            onChange={(e) => updateInput(item.id, inp.key, e.target.value)}
                            className="w-full h-8 px-2.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] font-mono tabular-nums text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
                          />
                        </label>
                      ))}
                    </div>

                    <div
                      data-testid={`formula-result-${item.id}`}
                      className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] ${TONE_CLASS[result.tone]}`}
                    >
                      <span className="font-mono font-bold tabular-nums text-[13.5px]">
                        Hasil: {result.valueLabel}
                      </span>
                      <span className="text-[11.5px] font-medium">{result.verdict}</span>
                    </div>
                  </div>

                  <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed border-t border-[var(--wt-border)] pt-2.5 mt-auto">
                    <strong className="font-semibold text-[var(--wt-text)]">Patokan Praktis:</strong>{' '}
                    {item.benchmarkNote}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
