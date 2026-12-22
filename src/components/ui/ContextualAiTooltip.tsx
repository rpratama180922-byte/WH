import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface ContextualAiTooltipProps {
  term: string;
  definition: string;
  formula?: string;
}

export const ContextualAiTooltip: React.FC<ContextualAiTooltipProps> = ({
  term,
  definition,
  formula,
}) => {
  const [show, setShow] = useState(false);

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow((v) => !v)}
        className="inline-flex items-center gap-1 text-[var(--wt-blue-text)] hover:underline font-medium decoration-dotted cursor-help"
      >
        <span>{term}</span>
        <HelpCircle className="w-3 h-3" />
      </button>

      {show && (
        <div className="absolute left-0 bottom-full mb-2 w-64 p-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-xl z-50 text-[11px] text-[var(--wt-text)]">
          <div className="font-semibold text-[var(--wt-text)] mb-1 flex items-center gap-1.5">
            <span>{term}</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono">
              Glosarium AI
            </span>
          </div>
          <p className="text-[var(--wt-muted)] leading-relaxed mb-1.5">{definition}</p>
          {formula && (
            <div className="font-mono text-[10px] text-[var(--wt-blue-text)] bg-[var(--wt-elevated)] p-1.5 rounded border border-[var(--wt-border)]">
              Rumus: {formula}
            </div>
          )}
        </div>
      )}
    </span>
  );
};
