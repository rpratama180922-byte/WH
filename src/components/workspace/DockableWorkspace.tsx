import React, { useState } from 'react';
import { Maximize2, Minimize2, X, LayoutGrid } from 'lucide-react';

interface DockableWorkspaceProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const DockableWorkspace: React.FC<DockableWorkspaceProps> = ({
  isOpen,
  onClose,
  title,
  children,
}) => {
  const [maximized, setMaximized] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed z-50 bg-[var(--wt-surface)] border border-[var(--wt-border)] shadow-2xl flex flex-col text-[var(--wt-text)] transition-all ${
        maximized ? 'inset-4 rounded-xl' : 'bottom-6 right-6 w-[560px] max-w-[calc(100vw-2rem)] h-[480px] rounded-xl'
      }`}
    >
      <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--wt-elevated)] border-b border-[var(--wt-border)] rounded-t-xl">
        <div className="flex items-center gap-2 min-w-0">
          <LayoutGrid className="w-4 h-4 text-[var(--wt-blue-text)] shrink-0" />
          <span className="text-xs font-semibold text-[var(--wt-text)] truncate">{title}</span>
          <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono border border-[var(--wt-blue-text)]/25 shrink-0">
            Panel Mengambang
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMaximized((v) => !v)}
            className="p-1 rounded text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)]"
            aria-label={maximized ? 'Perkecil panel' : 'Perbesar panel'}
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[var(--wt-muted)] hover:text-[var(--wt-negative)] hover:bg-[var(--wt-negative)]/10"
            aria-label="Tutup panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 p-4 overflow-y-auto">{children}</div>
    </div>
  );
};
