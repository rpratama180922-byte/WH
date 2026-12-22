import React from 'react';
import { AlignJustify, ListFilter } from 'lucide-react';

interface DensityToggleProps {
  density: 'comfortable' | 'compact';
  onChange: (d: 'comfortable' | 'compact') => void;
}

export const DensityToggle: React.FC<DensityToggleProps> = ({ density, onChange }) => {
  return (
    <div className="flex items-center gap-1 bg-[var(--wt-elevated)] p-0.5 rounded-lg border border-[var(--wt-border)]">
      <button
        type="button"
        onClick={() => onChange('comfortable')}
        className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors flex items-center gap-1.5 ${
          density === 'comfortable'
            ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] border border-[var(--wt-border-strong)] font-semibold'
            : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
        }`}
        title="Tampilan baris nyaman"
      >
        <AlignJustify className="w-3.5 h-3.5" />
        <span>Lega</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('compact')}
        className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors flex items-center gap-1.5 ${
          density === 'compact'
            ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] border border-[var(--wt-border-strong)] font-semibold'
            : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
        }`}
        title="Tampilan tabel padat untuk analisis cepat"
      >
        <ListFilter className="w-3.5 h-3.5" />
        <span>Padat</span>
      </button>
    </div>
  );
};
